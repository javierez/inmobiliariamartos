"use server";

import { z } from "zod";
import { db } from "../db";
import { contacts, notifications, listingContacts } from "~/server/db/schema";
import { eq, and } from "drizzle-orm";
import { env } from "~/env";

// Validation schema for property inquiry form
const propertyInquirySchema = z.object({
  name: z.string().min(1, "Name is required").max(200),
  email: z.string().email("Invalid email address"),
  phone: z.string().optional(),
  message: z.string().min(1, "Message is required").max(5000),
  propertyId: z.string(),
  propertyTitle: z.string(),
  propertyPrice: z.string().optional(),
});

export type PropertyInquiryData = z.infer<typeof propertyInquirySchema>;

export async function submitPropertyInquiry(formData: PropertyInquiryData) {
  try {
    // Validate input
    const validatedData = propertyInquirySchema.parse(formData);
    
    // Get account ID from environment
    const accountId = BigInt(env.NEXT_PUBLIC_ACCOUNT_ID);
    
    // Split name into first and last name
    const nameParts = validatedData.name.trim().split(' ');
    const firstName = nameParts[0] || '';
    const lastName = nameParts.slice(1).join(' ') || '';
    
    // Check if contact already exists
    const [existingContact] = await db
      .select()
      .from(contacts)
      .where(
        and(
          eq(contacts.accountId, accountId),
          eq(contacts.email, validatedData.email)
        )
      )
      .limit(1);
    
    let contactId: bigint;
    
    if (existingContact) {
      // Update existing contact with phone and append new message to notes
      contactId = existingContact.contactId;
      
      const updates: any = { updatedAt: new Date() };
      
      // Update phone if provided and not already set
      if (validatedData.phone && !existingContact.phone) {
        updates.phone = validatedData.phone;
      }
      
      // Append new message to existing notes
      const currentInfo = existingContact.additionalInfo || {};
      const existingNotes = (currentInfo as any).notes || '';
      const newMessage = `[${new Date().toLocaleDateString('es-ES')}] Consulta sobre propiedad "${validatedData.propertyTitle}": "${validatedData.message}"`;
      
      updates.additionalInfo = {
        ...currentInfo,
        notes: existingNotes ? `${existingNotes}\n${newMessage}` : newMessage,
        lastPropertyInquiry: new Date().toISOString(),
        lastInquiredProperty: {
          propertyId: validatedData.propertyId,
          title: validatedData.propertyTitle,
          price: validatedData.propertyPrice,
        },
      };
      
      await db
        .update(contacts)
        .set(updates)
        .where(eq(contacts.contactId, contactId));
    } else {
      // Create new contact
      const [newContact] = await db
        .insert(contacts)
        .values({
          accountId,
          firstName,
          lastName,
          email: validatedData.email,
          phone: validatedData.phone || null,
          additionalInfo: {
            source: 'website_property_inquiry',
            firstContactDate: new Date().toISOString(),
            notes: `Consulta sobre propiedad "${validatedData.propertyTitle}": "${validatedData.message}"`,
            lastPropertyInquiry: new Date().toISOString(),
            lastInquiredProperty: {
              propertyId: validatedData.propertyId,
              title: validatedData.propertyTitle,
              price: validatedData.propertyPrice,
            },
          },
          isActive: true,
        })
        .returning({ contactId: contacts.contactId });

      contactId = newContact!.contactId;
    }
    
    // Create listing-contact relationship
    await db.insert(listingContacts).values({
      listingId: BigInt(validatedData.propertyId),
      contactId: contactId,
      contactType: 'buyer',
      isActive: true,
    });
    
    // Create notification for the team
    await db.insert(notifications).values({
      accountId,
      userId: null, // Broadcast to all users in account
      fromUserId: null, // System/anonymous sender
      type: 'property_inquiry',
      title: `Consulta sobre propiedad: ${validatedData.propertyTitle}`,
      message: validatedData.message,
      category: 'properties',
      priority: 'high',
      entityType: 'listing',
      entityId: BigInt(validatedData.propertyId),
      metadata: {
        formData: {
          name: validatedData.name,
          email: validatedData.email,
          phone: validatedData.phone || null,
          submittedAt: new Date().toISOString(),
        },
        property: {
          id: validatedData.propertyId,
          title: validatedData.propertyTitle,
          price: validatedData.propertyPrice,
        },
        source: 'website_property_inquiry',
      },
      actionUrl: `/propiedades/${validatedData.propertyId}`,
      deliveryChannel: 'in_app',
      isDelivered: true,
      deliveredAt: new Date(),
      isActive: true,
    });
    
    return {
      success: true,
      contactId: contactId.toString(),
      message: 'Consulta enviada correctamente',
    };
    
  } catch (error) {
    console.error('Error submitting property inquiry:', error);
    
    if (error instanceof z.ZodError) {
      return {
        success: false,
        error: 'Datos del formulario inválidos',
        details: error.errors,
      };
    }
    
    return {
      success: false,
      error: 'Error al enviar la consulta. Por favor, inténtalo de nuevo.',
    };
  }
}