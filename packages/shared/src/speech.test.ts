import { describe, test } from "node:test";
import assert from "node:assert/strict";
import {
  groupH4,
  groupIngredients,
  groupSpeech,
  instructionsSpeech,
  lineNote,
  markdownTree,
  plainText,
  recipeSteps,
  speakable,
  speechHash,
  speechSections,
  stepDoneSpeech,
  toSpeech,
  type SpeechRecipe,
} from "./speech.ts";

// Ported from apps/sobremesa-app (features/voz/speech-text.test.ts, features/recetas/steps-speech.test.ts and
// features/recetas/speech.test.ts) with the same expectations.

describe("speakable", () => {
  const cases: [string, string][] = [
    ["2 cdas de azúcar", "2 cucharadas de azúcar"],
    ["1 tz de leche", "1 taza de leche"],
    ["3 tza de agua", "3 tazas de agua"],
    ["1 cda de sal", "1 cucharada de sal"],
    ["2 cdta de canela", "2 cucharaditas de canela"],
    ["1 cdita de vainilla", "1 cucharadita de vainilla"],
    ["500 g de queso", "500 gramos de queso"],
    ["1 kg de papa", "1 kilo de papa"],
    ["250 ml de crema", "250 mililitros de crema"],
    ["2 l de agua", "2 litros de agua"],
    ["3 pzas de chile", "3 piezas de chile"],
    ["1 pza de cebolla", "1 pieza de cebolla"],
    ["1.5 kg de carne", "1.5 kilos de carne"],
  ];
  for (const [input, out] of cases) test(`${input} -> ${out}`, () => assert.equal(speakable(input), out));

  const fractions: [string, string][] = [
    ["½ kg de carne", "medio kilo de carne"],
    ["½ tz de azúcar", "media taza de azúcar"],
    ["1/2 tz de azúcar", "media taza de azúcar"],
    ["¼ tz de aceite", "un cuarto de taza de aceite"],
    ["3/4 de taza de harina", "tres cuartos de taza de harina"],
    ["¾ tz de leche", "tres cuartos de taza de leche"],
    ["1 1/2 tz de harina", "una taza y media de harina"],
    ["1½ kg de carne", "un kilo y medio de carne"],
    ["2 ½ tz de agua", "2 tazas y media de agua"],
    ["1 ¼ l de caldo", "un litro y un cuarto de caldo"],
    ["½ h", "media hora"],
  ];
  for (const [input, out] of fractions) test(`fraction ${input} -> ${out}`, () => assert.equal(speakable(input), out));

  test("expands time and temperature", () => {
    assert.equal(speakable("Hornea a 180 °C por 20 min"), "Hornea a 180 grados por 20 minutos");
    assert.equal(speakable("Reposa 1 h o 2 hr a 4°C"), "Reposa 1 hora o 2 horas a 4 grados");
  });

  const temperatures: [string, string][] = [
    ["1 °C", "1 grado"],
    ["21 °C", "21 grados"],
    ["11°C", "11 grados"],
    ["Esteriliza a 121 °C", "Esteriliza a 121 grados"],
    ["Baja a 0.5 °C", "Baja a 0.5 grados"],
  ];
  for (const [input, out] of temperatures)
    test(`temperature ${input} -> ${out}`, () => assert.equal(speakable(input), out));

  test("leaves abbreviations that don't follow a quantity", () => {
    assert.equal(speakable("La h es muda; usa l o g"), "La h es muda; usa l o g");
    assert.equal(speakable("2 huevos y ⅓ tz"), "2 huevos y ⅓ tz");
  });

  test("eats the abbreviation period only mid-sentence", () => {
    assert.equal(speakable("2 cdas. de azúcar"), "2 cucharadas de azúcar");
    assert.equal(speakable("Hornea 20 min. Deja"), "Hornea 20 minutos. Deja");
  });
});

describe("toSpeech", () => {
  test("splits sentences and expands abbreviations", () => {
    assert.deepEqual(toSpeech("Hornea a 180 °C por 20 min. Deja enfriar."), [
      "Hornea a 180 grados por 20 minutos.",
      "Deja enfriar.",
    ]);
  });

  test("splits on ! ? : ; and line breaks", () => {
    assert.deepEqual(toSpeech("Para la masa: mezcla; amasa\n¿Listo? ¡Sirve!"), [
      "Para la masa:",
      "mezcla;",
      "amasa",
      "¿Listo?",
      "¡Sirve!",
    ]);
  });

  test("does not split decimals", () => {
    assert.deepEqual(toSpeech("Usa 1.5 kg de carne. Sala."), ["Usa 1.5 kilos de carne.", "Sala."]);
  });

  test("keeps only the text of links and drops URLs", () => {
    const out = toSpeech("Mira [la receta](https://x.com/a_b) o <https://y.com> y https://z.com/q?a=1 hoy.").join(" ");
    assert.match(out, /la receta/);
    assert.doesNotMatch(out, /https?:|x\.com|y\.com|z\.com/);
  });

  test("removes Markdown marks", () => {
    const md =
      "#### Para la masa\n\n- **2 cdas** de _azúcar_\n* 1 tz de leche\n> Un ~~secreto~~ `aquí`\n\n1. Mezcla todo\n\n---";
    const out = toSpeech(md);
    assert.deepEqual(out, ["Para la masa", "2 cucharadas de azúcar", "1 taza de leche", "Un secreto aquí", "Mezcla todo"]);
    assert.doesNotMatch(out.join(" "), /[#*_]/);
  });

  test("drops raw HTML tags with what they enclose, as the page does", () => {
    assert.deepEqual(toSpeech("Hola <script>alert(1)</script> <b>negrita</b> mundo<br/> fin."), ["Hola mundo fin."]);
  });

  for (const input of ["", "   \n  ", "####", "- \n> \n---", "**  **"])
    test(`gives no sentences for ${JSON.stringify(input)}`, () => assert.deepEqual(toSpeech(input), []));

  test("is deterministic", () => {
    const md = "## Pozole\n½ kg de maíz. Cuece 2 h!";
    assert.deepEqual(toSpeech(md), toSpeech(md));
  });
});

describe("markdownTree", () => {
  test("drops raw HTML and what an inline tag encloses, but not the blocks after an unclosed one", () => {
    const text = plainText(markdownTree("Hola <b>oculto</b> mundo\n\n<div>\n\nSigue <i>sin cerrar"));
    assert.equal(text, "Hola  mundo\nSigue \n");
  });
});

describe("groupH4", () => {
  const shape = (md: string) =>
    groupH4(markdownTree(md).children ?? []).map((g) =>
      Array.isArray(g) ? g.map((n) => plainText(n).trim()) : plainText(g).trim(),
    );

  test("gathers each #### with what follows, up to a title of level 4 or higher", () => {
    assert.deepEqual(shape("Intro\n\n#### A\n\nuno\n\n##### sub\n\ndos\n\n#### B\n\ntres\n\n### C\n\nfuera\n\n## D"), [
      "Intro",
      ["A", "uno", "sub", "dos"],
      ["B", "tres"],
      "C",
      "fuera",
      "D",
    ]);
  });

  test("a level 1 title also ends the section; without #### nothing is gathered", () => {
    assert.deepEqual(shape("#### A\n\nuno\n\n# Fin\n\ndos"), [["A", "uno"], "Fin", "dos"]);
    assert.deepEqual(shape("## A\n\nuno"), ["A", "uno"]);
  });

  test("only top-level titles count", () => {
    assert.deepEqual(shape("#### A\n\n> #### citado\n\nsigue"), [["A", "citado", "sigue"]]);
  });
});

const said = (md: string) => toSpeech(instructionsSpeech(md));

describe("instructionsSpeech", () => {
  test("announces each step of a numbered list", () => {
    assert.deepEqual(said("1. Lava el maíz.\n2) Agrega 2 cdas de sal."), [
      "Paso 1.",
      "Lava el maíz.",
      "Paso 2.",
      "Agrega 2 cucharadas de sal.",
    ]);
  });

  test("numbers as the page shows: from each list's start, one more per item, whatever was written", () => {
    const md = "#### Marinar\n\n1. Unta sal.\n1. Reposa 2 h.\n\n#### Cocinar\n\n3. Asa 20 min.\n5. Sirve.";
    assert.deepEqual(said(md), [
      "Marinar",
      "Paso 1.",
      "Unta sal.",
      "Paso 2.",
      "Reposa 2 horas.",
      "Cocinar",
      "Paso 3.",
      "Asa 20 minutos.",
      "Paso 4.",
      "Sirve.",
    ]);
  });

  test("leaves unnumbered instructions, decimals and bullet lists alone, and drops raw HTML", () => {
    assert.deepEqual(said("Mezcla 1.5 kg de masa <b>oculto</b>.\n\n- sal"), ["Mezcla 1.5 kilos de masa .", "sal"]);
  });
});

describe("recipeSteps", () => {
  test("lists every numbered step in page order, numbered as shown, with its text and time", () => {
    const steps = recipeSteps(
      "Intro de 5 min.\n\n#### Marinar\n\n1. Unta **sal**.\n1. Reposa 2 h y 30 min.\n\n- nota\n\n3. Asa [20 min](https://x.mx).",
    );
    assert.deepEqual(
      steps.map(({ n, text, minutes }) => ({ n, text, minutes })),
      [
        { n: 1, text: "Unta sal.", minutes: 0 },
        { n: 2, text: "Reposa 2 h y 30 min.", minutes: 150 },
        { n: 3, text: "Asa 20 min.", minutes: 20 },
      ],
    );
    assert.equal(new Set(steps.map((s) => s.offset)).size, 3);
  });

  test("is empty for instructions without a numbered list", () => {
    assert.deepEqual(recipeSteps("Mezcla y hornea 20 min.\n\n- sal"), []);
  });
});

describe("stepDoneSpeech", () => {
  const steps = recipeSteps("4. Hornea 20 min.\n5. Sirve.");

  test("names the step that ended and the next one with its text", () => {
    assert.equal(stepDoneSpeech(steps, 0), "Terminó el paso 4. Sigue con el paso 5: Sirve.");
  });

  test("says it was the last step", () => {
    assert.equal(stepDoneSpeech(steps, 1), "Terminó el último paso. ¡Buen provecho!");
  });
});

describe("groupIngredients", () => {
  test("groups lines in order of first appearance, ungrouped first, keeping the text as written", () => {
    const lines = [
      { group: "Masa", text: "500 g de harina" },
      { text: "Sal al gusto" },
      { group: "Relleno", text: "1 taza de nata" },
      { group: "Masa ", text: "2 huevos" },
      { group: "  ", text: "Agua" },
    ];
    assert.deepEqual(groupIngredients(lines), [
      { name: "", lines: [{ text: "Sal al gusto" }, { group: "  ", text: "Agua" }] },
      {
        name: "Masa",
        lines: [
          { group: "Masa", text: "500 g de harina" },
          { group: "Masa ", text: "2 huevos" },
        ],
      },
      { name: "Relleno", lines: [{ group: "Relleno", text: "1 taza de nata" }] },
    ]);
  });

  test("has no groups without lines", () => {
    assert.deepEqual(groupIngredients(null), []);
    assert.deepEqual(groupIngredients([]), []);
  });
});

describe("lineNote", () => {
  test("is the note when the text does not say it", () => {
    assert.equal(lineNote({ text: "2 chiles poblanos", note: "asados y pelados" }), "asados y pelados");
  });

  test("is empty when the text already has it, ignoring case, accents and spaces", () => {
    assert.equal(lineNote({ text: "Perejil al gusto", note: "al gusto" }), "");
    assert.equal(lineNote({ text: "Sal AL  GUSTO", note: " Al gústo " }), "");
    assert.equal(lineNote({ text: "1 taza de nata" }), "");
  });
});

describe("groupSpeech", () => {
  test("says the group's name, then its lines with the notes the text lacks", () => {
    assert.equal(
      groupSpeech({
        name: "Para la masa",
        lines: [
          { text: "500 g de harina", note: "cernida" },
          { text: "Sal al gusto", note: "al gusto" },
        ],
      }),
      "Para la masa:\n500 g de harina (cernida)\nSal al gusto",
    );
  });

  test("says only the lines of a group without name", () => {
    assert.equal(groupSpeech({ name: "", lines: [{ text: "2 huevos" }] }), "2 huevos");
  });
});

describe("speechSections", () => {
  const recipe: SpeechRecipe = {
    servings: 4,
    yield: "12 piezas",
    ingredient_lines: [
      { text: "Sal al gusto" },
      { group: "Para la masa", text: "500 g de harina", note: "cernida" },
      { group: "Para el relleno", text: "1 kg de carne" },
      { group: "Para la masa", text: "2 cdas de manteca" },
    ],
    instructions:
      "Intro.\n\n#### Marinar\n\nUnta la carne.\n\n1. Mezcla.\n2. Reposa 2 h.\n\n#### Cocinar\n\n1. Hornea 20 min a 180 °C.\n2. Sirve.",
    story: "Mi abuela.\n\n#### El origen\n\nVenía de Linares.\n\n## Otro\n\nFuera.",
  };

  test("gives each ▶ its sentences, in the order of the page", () => {
    assert.deepEqual(speechSections(recipe), [
      {
        key: "ingredients",
        sentences: [
          "4 personas",
          "Rinde 12 piezas",
          "Sal al gusto",
          "Para la masa:",
          "500 gramos de harina (cernida)",
          "2 cucharadas de manteca",
          "Para el relleno:",
          "1 kilo de carne",
        ],
      },
      {
        key: "ingredients:Para la masa",
        sentences: ["Para la masa:", "500 gramos de harina (cernida)", "2 cucharadas de manteca"],
      },
      { key: "ingredients:Para el relleno", sentences: ["Para el relleno:", "1 kilo de carne"] },
      {
        key: "preparation",
        sentences: [
          "Intro.",
          "Marinar",
          "Unta la carne.",
          "Paso 1.",
          "Mezcla.",
          "Paso 2.",
          "Reposa 2 horas.",
          "Cocinar",
          "Paso 1.",
          "Hornea 20 minutos a 180 grados.",
          "Paso 2.",
          "Sirve.",
        ],
      },
      {
        key: "h4:instructions:1",
        sentences: ["Marinar", "Unta la carne.", "Mezcla.", "Reposa 2 horas."],
      },
      { key: "step:1", sentences: ["Mezcla."] },
      { key: "step:2", sentences: ["Reposa 2 horas."] },
      { key: "notice:2", sentences: ["Terminó el paso 2.", "Sigue con el paso 1:", "Hornea 20 minutos a 180 grados."] },
      { key: "h4:instructions:2", sentences: ["Cocinar", "Hornea 20 minutos a 180 grados.", "Sirve."] },
      { key: "step:3", sentences: ["Hornea 20 minutos a 180 grados."] },
      { key: "notice:3", sentences: ["Terminó el paso 1.", "Sigue con el paso 2:", "Sirve."] },
      { key: "step:4", sentences: ["Sirve."] },
      { key: "h4:story:1", sentences: ["El origen", "Venía de Linares."] },
    ]);
  });

  test("matches what each ▶ of the page is given", () => {
    const sections = new Map(speechSections(recipe).map((s) => [s.key, s.sentences]));
    const steps = recipeSteps(recipe.instructions);
    assert.deepEqual(sections.get("preparation"), toSpeech(instructionsSpeech(recipe.instructions)));
    assert.deepEqual(sections.get("notice:3"), toSpeech(stepDoneSpeech(steps, 2)));
  });

  test("a last step with a time says it was the last; one person; no yield", () => {
    const keys = speechSections({
      servings: 1,
      yield: "",
      ingredient_lines: [{ text: "2 huevos" }],
      instructions: "1. Bate.\n2. Fríe 5 min.",
      story: "",
    });
    assert.deepEqual(keys, [
      { key: "ingredients", sentences: ["1 persona", "2 huevos"] },
      { key: "preparation", sentences: ["Paso 1.", "Bate.", "Paso 2.", "Fríe 5 minutos."] },
      { key: "step:1", sentences: ["Bate."] },
      { key: "step:2", sentences: ["Fríe 5 minutos."] },
      { key: "notice:2", sentences: ["Terminó el último paso.", "¡Buen provecho!"] },
    ]);
  });

  test("puts a step's notice after its nested steps, where the page draws its box", () => {
    const keys = speechSections({
      servings: 0,
      yield: "",
      ingredient_lines: null,
      instructions: "1. Uno 5 min\n2. Dos 10 min\n   1. Sub 15 min\n   2. Sub b 3 min\n3. Final",
      story: "",
    }).map((s) => s.key);
    assert.deepEqual(keys, [
      "preparation",
      "step:1",
      "notice:1",
      "step:2",
      "step:3",
      "notice:3",
      "step:4",
      "notice:4",
      "notice:2",
      "step:5",
    ]);
  });

  test("leaves out what the page doesn't show or has nothing to say", () => {
    assert.deepEqual(
      speechSections({ servings: 4, yield: "", ingredient_lines: null, instructions: "", story: "" }),
      [],
    );
    const keys = speechSections({
      servings: 0,
      yield: "",
      ingredient_lines: [],
      instructions: "<b>x</b>",
      story: "####\n\n",
    }).map((s) => s.key);
    assert.deepEqual(keys, []);
  });

  test("keeps the keys when the text changes", () => {
    const edited = { ...recipe, instructions: recipe.instructions.replace("Mezcla.", "Mezcla bien todo.") };
    const keys = (r: SpeechRecipe) => speechSections(r).map((s) => s.key);
    assert.deepEqual(keys(edited), keys(recipe));
  });

  test("reads a note: title and body, then each ####", () => {
    assert.deepEqual(speechSections({ title: "La cocina de mi abuela", body: "Olía a canela.\n\n#### El fogón\n\nDe leña." }), [
      { key: "memory", sentences: ["La cocina de mi abuela", "Olía a canela.", "El fogón", "De leña."] },
      { key: "h4:body:1", sentences: ["El fogón", "De leña."] },
    ]);
  });
});

describe("speechHash", () => {
  const sentences = ["Paso 1.", "Mezcla."];

  test("is a stable SHA-256 in hex", async () => {
    const h = await speechHash(sentences, "es_MX-claude-high", { silence: 0.35 });
    assert.match(h, /^[0-9a-f]{64}$/);
    assert.equal(await speechHash([...sentences], "es_MX-claude-high", { silence: 0.35 }), h);
  });

  test("changes with the text, the voice or the parameters, not with the parameters' order", async () => {
    const base = await speechHash(sentences, "es_MX-claude-high", { silence: 0.35, rate: 1 });
    assert.notEqual(await speechHash(["Paso 1.", "Mezcla bien."], "es_MX-claude-high", { silence: 0.35, rate: 1 }), base);
    assert.notEqual(await speechHash(["Paso 1. Mezcla."], "es_MX-claude-high", { silence: 0.35, rate: 1 }), base);
    assert.notEqual(await speechHash(sentences, "es_MX-ald-medium", { silence: 0.35, rate: 1 }), base);
    assert.notEqual(await speechHash(sentences, "es_MX-claude-high", { silence: 0.5, rate: 1 }), base);
    assert.equal(await speechHash(sentences, "es_MX-claude-high", { rate: 1, silence: 0.35 }), base);
  });
});
