import { COOKIE_NAME } from "@shared/const";
import { getSessionCookieOptions } from "./_core/cookies";
import { systemRouter } from "./_core/systemRouter";
import { publicProcedure, protectedProcedure, router } from "./_core/trpc";
import { TRPCError } from "@trpc/server";
import { z } from "zod";
import { notifyOwner } from "./_core/notification";
import {
  getAllProjects,
  getProjectsByCategory,
  getProjectById,
  createContactSubmission,
  getAllContactSubmissions,
  updateContactSubmissionStatus,
  getAllTestimonials,
  getAllSkills,
  getSkillsByCategory,
} from "./db";

export const appRouter = router({
  // if you need to use socket.io, read and register route in server/_core/index.ts, all api should start with '/api/' so that the gateway can route correctly
  system: systemRouter,
  auth: router({
    me: publicProcedure.query((opts) => opts.ctx.user),
    logout: publicProcedure.mutation(({ ctx }) => {
      const cookieOptions = getSessionCookieOptions(ctx.req);
      ctx.res.clearCookie(COOKIE_NAME, { ...cookieOptions, maxAge: -1 });
      return {
        success: true,
      } as const;
    }),
  }),

  projects: router({
    list: publicProcedure.query(() => getAllProjects()),
    listByCategory: publicProcedure
      .input(z.enum(["web", "mobile"]))
      .query(({ input }) => getProjectsByCategory(input)),
    getById: publicProcedure.input(z.number()).query(({ input }) => getProjectById(input)),
  }),

  contact: router({
    submit: publicProcedure
      .input(
        z.object({
          name: z.string().min(1),
          email: z.string().email(),
          phone: z.string().min(1),
          companyName: z.string().optional(),
          projectType: z.string().min(1),
          budget: z.string().min(1),
          message: z.string().min(1),
          referralSource: z.string().optional(),
        })
      )
      .mutation(async ({ input }) => {
        const enrichedMessage = [
          input.companyName ? `Company: ${input.companyName}` : null,
          `Phone: ${input.phone}`,
          input.referralSource ? `Heard via: ${input.referralSource}` : null,
          "",
          input.message,
        ]
          .filter((line) => line !== null)
          .join("\n");

        await createContactSubmission({
          name: input.name,
          email: input.email,
          projectType: input.projectType,
          budget: input.budget,
          message: enrichedMessage,
        });
        await notifyOwner({
          title: `New Contact Submission from ${input.name}`,
          content: `Services: ${input.projectType}\nBudget: ${input.budget}\nEmail: ${input.email}\nPhone: ${input.phone}${input.companyName ? `\nCompany: ${input.companyName}` : ""}${input.referralSource ? `\nReferral: ${input.referralSource}` : ""}\n\nMessage:\n${input.message}`,
        });
        return { success: true };
      }),

    listSubmissions: protectedProcedure.query(({ ctx }) => {
      if (ctx.user?.role !== "admin") throw new TRPCError({ code: "FORBIDDEN" });
      return getAllContactSubmissions();
    }),

    updateStatus: protectedProcedure
      .input(z.object({ id: z.number(), status: z.enum(["new", "read", "archived"]) }))
      .mutation(async ({ input, ctx }) => {
        if (ctx.user?.role !== "admin") throw new TRPCError({ code: "FORBIDDEN" });
        await updateContactSubmissionStatus(input.id, input.status);
        return { success: true };
      }),
  }),

  testimonials: router({
    list: publicProcedure.query(() => getAllTestimonials()),
  }),

  skills: router({
    list: publicProcedure.query(() => getAllSkills()),
    listByCategory: publicProcedure
      .input(z.string())
      .query(({ input }) => getSkillsByCategory(input)),
  }),

  stats: router({
    liveCounter: publicProcedure.query(() => ({
      websitesLaunched: 8,
      appsDeployed: 7,
      usersGenerated: 14892,
      roiDelivered: 423,
      updatedAt: new Date(),
    })),
  }),
});

export type AppRouter = typeof appRouter;
