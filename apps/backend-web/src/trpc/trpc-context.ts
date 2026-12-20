import { Logger } from '@nestjs/common';
import {
  ListTrendingContent,
  createAdminAuthUseCases,
  createCatalogUseCases,
  createPlaygroundUseCases,
  createPortfolioUseCases,
  SearchCatalog,
  ResolveCreatorIdentity,
  createPrivateSkillUseCases,
} from '@agentrepo/application';
import { BackendEnvironments } from '@agentrepo/config';
import {
  PrismaPopularityRepository,
  DeepSeekCoderService,
  InternalWorkflowClient,
  PrismaContributorRepository,
  SupabaseContributorVerifier,
  PrismaAdminSessionRepository,
  PrismaAdminUserRepository,
  PrismaAgentRepository,
  PrismaAgentVersionRepository,
  PrismaBlogPostRepository,
  PrismaContactRequestRepository,
  PrismaGlobalSearchRepository,
  PrismaPlaygroundDeploymentRepository,
  PrismaPlaygroundTokenRepository,
  PrismaService,
  PrismaSkillRepository,
  PrismaSkillVersionRepository,
  StaticCodeValidator,
  SupabasePasswordAuthenticator,
  PrismaPrivateSkillRepository,
  R2MediaStorageService,
} from '@agentrepo/infrastructure';
import {
  createSessionToken,
  TRPCContext,
  verifySessionToken,
} from '@agentrepo/trpc';
import type { CreateExpressContextOptions } from '@trpc/server/adapters/express';

const BEARER_PREFIX = 'Bearer ';

const ACCESS_TTL_MS = 15 * 60 * 1000;
const REFRESH_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const ROTATION_GRACE_MS = 30 * 1000;

function extractBearerToken(
  authorization: string | undefined,
): string | undefined {
  if (!authorization?.startsWith(BEARER_PREFIX)) {
    return undefined;
  }
  return authorization.slice(BEARER_PREFIX.length);
}

/**
 * Composition root for the tRPC layer: wires Prisma repositories into the
 * application use cases and resolves the admin session per request.
 */
export function buildCreateContext(prisma: PrismaService) {
  const popularityRepository = new PrismaPopularityRepository(prisma);
  const popularity = {
    list: new ListTrendingContent(popularityRepository),
    recordView: popularityRepository.recordView.bind(popularityRepository),
  };
  const privateSkills = createPrivateSkillUseCases(
    new PrismaPrivateSkillRepository(prisma),
  );
  const catalog = createCatalogUseCases({
    skillRepository: new PrismaSkillRepository(prisma),
    agentRepository: new PrismaAgentRepository(prisma),
    blogPostRepository: new PrismaBlogPostRepository(prisma),
    skillVersionRepository: new PrismaSkillVersionRepository(prisma),
    agentVersionRepository: new PrismaAgentVersionRepository(prisma),
  });
  const creatorIdentity = new ResolveCreatorIdentity({
    contributors: new PrismaContributorRepository(prisma),
    sessions: new SupabaseContributorVerifier({
      url: BackendEnvironments.NEXT_PUBLIC_SUPABASE_URL,
      publishableKey: BackendEnvironments.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    }),
  });
  const globalSearch = new SearchCatalog(
    new PrismaGlobalSearchRepository(prisma),
  );
  const portfolioLogger = new Logger('ContactWorkflow');
  const portfolio = createPortfolioUseCases({
    contactRequestRepository: new PrismaContactRequestRepository(prisma),
    contactWorkflowDispatcher: new InternalWorkflowClient({
      baseUrl: BackendEnvironments.BACKEND_AI_SERVICE_URL,
      internalKey: BackendEnvironments.INTERNAL_COMMUNICATION_API_SECRET,
    }),
    logger: {
      warn: (message) => portfolioLogger.warn(message),
      error: (message, stack) => portfolioLogger.error(message, stack),
    },
  });
  const playground = createPlaygroundUseCases({
    tokenRepository: new PrismaPlaygroundTokenRepository(prisma),
    deploymentRepository: new PrismaPlaygroundDeploymentRepository(prisma),
    codeGenerator: new DeepSeekCoderService({
      apiKey: BackendEnvironments.DEEPSEEK_API_KEY,
      model: BackendEnvironments.DEEPSEEK_MODEL,
      baseUrl: BackendEnvironments.DEEPSEEK_BASE_URL,
    }),
    codeValidator: new StaticCodeValidator(),
  });
  const adminAuth = createAdminAuthUseCases({
    sessions: new PrismaAdminSessionRepository(prisma),
    accessTokens: {
      issue: (ttlMs) =>
        createSessionToken(BackendEnvironments.AUTH_SECRET, ttlMs, 'access'),
    },
    passwordAuthenticator: new SupabasePasswordAuthenticator({
      url: BackendEnvironments.NEXT_PUBLIC_SUPABASE_URL,
      publishableKey: BackendEnvironments.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    }),
    tokenVerifier: new SupabaseContributorVerifier({
      url: BackendEnvironments.NEXT_PUBLIC_SUPABASE_URL,
      publishableKey: BackendEnvironments.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    }),
    adminUsers: new PrismaAdminUserRepository(prisma),
    config: {
      accessTtlMs: ACCESS_TTL_MS,
      refreshTtlMs: REFRESH_TTL_MS,
      rotationGraceMs: ROTATION_GRACE_MS,
    },
  });

  const mediaStorage =
    BackendEnvironments.R2_ACCOUNT_ID &&
    BackendEnvironments.R2_BUCKET &&
    BackendEnvironments.R2_PUBLIC_URL &&
    BackendEnvironments.R2_ACCESS_KEY_ID &&
    BackendEnvironments.R2_SECRET_ACCESS_KEY
      ? new R2MediaStorageService({
          accountId: BackendEnvironments.R2_ACCOUNT_ID,
          bucket: BackendEnvironments.R2_BUCKET,
          publicUrl: BackendEnvironments.R2_PUBLIC_URL,
          accessKeyId: BackendEnvironments.R2_ACCESS_KEY_ID,
          secretAccessKey: BackendEnvironments.R2_SECRET_ACCESS_KEY,
        })
      : undefined;

  return async function createContext({
    req,
    res,
  }: CreateExpressContextOptions): Promise<TRPCContext> {
    if (
      req.path
        .split('/')
        .at(-1)
        ?.split(',')
        .some((name) => name.startsWith('privateSkills.'))
    ) {
      res.setHeader('Cache-Control', 'private, no-store');
      res.setHeader('X-Robots-Tag', 'noindex, nofollow');
    }
    const token = extractBearerToken(req.headers.authorization);
    const isAdmin = await verifySessionToken(
      token,
      BackendEnvironments.AUTH_SECRET,
    );
    const creatorUserId =
      token && !isAdmin ? await creatorIdentity.execute(token) : null;

    return {
      isAdmin,
      creatorUserId,
      clientIp: req.ip ?? null,
      adminAuth,
      catalog,
      privateSkills,
      popularity,
      globalSearch,
      portfolio,
      playground,
      mediaStorage,
    };
  };
}
