-- CreateTable
CREATE TABLE "BlogPostSlug" (
    "slug" TEXT NOT NULL,
    "postId" TEXT NOT NULL,
    "locale" TEXT,
    "isCanonical" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "BlogPostSlug_pkey" PRIMARY KEY ("slug")
);

-- CreateIndex
CREATE INDEX "BlogPostSlug_postId_idx" ON "BlogPostSlug"("postId");

-- CreateIndex
CREATE INDEX "BlogPostSlug_postId_locale_isCanonical_idx" ON "BlogPostSlug"("postId", "locale", "isCanonical");

-- AddForeignKey
ALTER TABLE "BlogPostSlug" ADD CONSTRAINT "BlogPostSlug_postId_fkey" FOREIGN KEY ("postId") REFERENCES "BlogPost"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Backfill existing blog post base slugs
INSERT INTO "BlogPostSlug" ("slug", "postId", "locale", "isCanonical")
SELECT "slug", "id", "sourceLocale", true
FROM "BlogPost"
ON CONFLICT ("slug") DO NOTHING;
