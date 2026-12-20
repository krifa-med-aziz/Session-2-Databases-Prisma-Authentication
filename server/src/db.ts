import { PrismaClient } from '@prisma/client';

// TEACHING: Create ONE shared PrismaClient instance for the entire server.
// WHY: Creating a new PrismaClient per request exhausts database connection pools.
export const prisma = new PrismaClient();
