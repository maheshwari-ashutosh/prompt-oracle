import { z } from 'zod';

export const ConfigSchema = z.object({
  defaults: z
    .object({
      enhancer: z.string().default('copilot'),
      enhancerModel: z.string().default('gpt-4.1'),
      targetModel: z.string().default('gpt-4.1')
    })
    .default({}),
  adapters: z
    .object({
      copilot: z
        .object({
          commandTemplate: z
            .string()
            .default('copilot -p {{prompt}} --model {{model}} --silent'),
          continueTemplate: z.string().optional(),
          supportsConversation: z.boolean().default(false),
          conversationIdRegex: z.string().optional(),
          defaultModel: z.string().optional()
        })
        .optional()
    })
    .default({}),
  output: z
    .object({
      autoCopyToClipboard: z.boolean().default(true)
    })
    .default({})
});

export type AppConfig = z.infer<typeof ConfigSchema>;
