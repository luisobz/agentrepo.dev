import { TRPCError } from '@trpc/server';
import { z } from 'zod';
import { adminProcedure, router } from '../trpc';

const uploadImageInputSchema = z.object({
  folder: z.enum(['blog', 'skills', 'agents']),
  filename: z.string().trim().min(1).max(120),
  contentType: z.enum(['image/png', 'image/jpeg', 'image/webp']),
  base64: z.string().min(16).max(3_000_000),
});

export const mediaRouter = router({
  admin: router({
    upload: adminProcedure
      .input(uploadImageInputSchema)
      .mutation(async ({ input, ctx }) => {
        if (!ctx.mediaStorage) {
          throw new TRPCError({
            code: 'PRECONDITION_FAILED',
            message: 'Media storage is not configured',
          });
        }
        const bytes = Buffer.from(input.base64, 'base64');
        return ctx.mediaStorage.uploadImage({
          folder: input.folder,
          filename: input.filename,
          contentType: input.contentType,
          bytes,
        });
      }),
  }),
});
