import { MinusIcon, PlusIcon } from "lucide-react";
import type { Faq } from "@sobremesa/shared";
import { Markdown } from "@/components/Markdown";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";

/** The questions of a category (FAQContact.png): light blue boxes with a fine edge, the question to the left and +
 *  to the right (− when open). Several can be open at once; the answer is Markdown without raw HTML. */
export function FaqAccordion({ faqs }: { faqs: Faq[] }) {
  return (
    <Accordion type="multiple" className="flex flex-col gap-6">
      {faqs.map((faq) => (
        <AccordionItem
          key={faq.id}
          value={faq.id}
          className="rounded-lg border border-tinta bg-faq-cielo last:border-b"
        >
          <AccordionTrigger
            level={4}
            className="group items-center rounded-lg px-6 py-4.5 font-cuenta text-lg font-medium text-cafe hover:no-underline"
            icon={
              <span aria-hidden className="shrink-0 text-cafe [&_svg]:size-7 [&_svg]:stroke-[1.5]">
                <PlusIcon className="group-data-[state=open]:hidden" />
                <MinusIcon className="hidden group-data-[state=open]:block" />
              </span>
            }
          >
            {faq.question}
          </AccordionTrigger>
          <AccordionContent className="px-6 pb-5">
            <Markdown className="font-cuenta text-base leading-7 text-tinta md:text-lg md:leading-8">
              {faq.answer}
            </Markdown>
          </AccordionContent>
        </AccordionItem>
      ))}
    </Accordion>
  );
}
