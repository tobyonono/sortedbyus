import { defineArrayMember, defineField, defineType } from "sanity";
import { HelpCircleIcon } from "@sanity/icons/HelpCircle";

/** An answer for the agent desk that no page on the site gives. Page content is picked up without one of these. */
export const deskFact = defineType({
  name: "deskFact",
  title: "Desk answer",
  type: "document",
  icon: HelpCircleIcon,
  description: "An answer for AI assistants to give when the website's pages don't cover the question.",
  fields: [
    defineField({ name: "question", title: "Question", type: "string", description: "The way a customer would ask it.", validation: (r) => r.required().max(140) }),
    defineField({
      name: "answer",
      title: "Answer",
      type: "text",
      rows: 6,
      description: "Given word for word. Two or three sentences is plenty.",
      validation: (r) => [r.required().max(1500), r.custom((v) => (v && /\[[^\]]+\]/.test(v) ? "Fill in the [square brackets]. The desk holds this answer back until you do." : true)).warning()],
    }),
    defineField({
      name: "live",
      title: "Use this on the desk",
      type: "boolean",
      initialValue: false,
      description: "Off keeps it out of the desk’s answers. Anything you publish can still be read through Sanity, so keep private notes out of here or leave them as a draft.",
    }),
    defineField({ name: "alsoAsked", title: "Other ways people ask it", type: "array", of: [defineArrayMember({ type: "string" })], description: "Helps the desk find this answer. Never shown." }),
    defineField({ name: "topic", title: "Topic", type: "string", description: "Groups answers on the desk, such as “Costs and payment”." }),
    defineField({
      name: "link",
      title: "Page with more on this",
      type: "string",
      description: "A page on the website, such as /how-it-works.",
      validation: (r) => r.regex(/^\/[^\s]*$/, { name: "a page address starting with /" }),
    }),
    defineField({ name: "owner", title: "Who keeps this right", type: "string", description: "A role reads better than a name here, as this is public." }),
    defineField({ name: "checkedOn", title: "Last checked", type: "date", description: "The Agent desk tab lists answers nobody has checked for 90 days." }),
  ],
  orderings: [{ title: "Last checked, oldest first", name: "checkedAsc", by: [{ field: "checkedOn", direction: "asc" }] }],
  preview: {
    select: { title: "question", live: "live", topic: "topic" },
    prepare: ({ title, live, topic }) => ({ title, subtitle: [live ? "On the desk" : "Off", topic].filter(Boolean).join(" · ") }),
  },
});
