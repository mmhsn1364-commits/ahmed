import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 200, headers: corsHeaders });
  }

  try {
    const { lectureId, processedId } = await req.json();

    if (!lectureId || !processedId) {
      return new Response(JSON.stringify({ error: "Missing lectureId or processedId" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
    );

    // Fetch lecture content
    const { data: lecture, error: lectureErr } = await supabase
      .from("lectures")
      .select("title, content")
      .eq("id", lectureId)
      .single();

    if (lectureErr || !lecture) {
      await supabase.from("processed_lectures").update({
        status: "error",
        error_message: "Lecture not found",
      }).eq("id", processedId);
      return new Response(JSON.stringify({ error: "Lecture not found" }), {
        status: 404,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const openaiKey = Deno.env.get("OPENAI_API_KEY");

    if (!openaiKey) {
      // No OpenAI key — generate mock data so the UI works without a key
      const mockQuestions = [
        {
          question: `What is the main topic covered in "${lecture.title}"?`,
          options: [
            "The primary concepts introduced in this lecture",
            "An unrelated topic",
            "Historical background only",
            "None of the above",
          ],
          correct_answer: 0,
          explanation: "The lecture focuses on introducing core concepts in this subject area.",
        },
        {
          question: "Which of the following best describes a key concept from this lecture?",
          options: [
            "A secondary idea mentioned briefly",
            "The foundational principle explained in detail",
            "A conclusion not supported by evidence",
            "An example from a different field",
          ],
          correct_answer: 1,
          explanation: "The foundational principle is presented as the central theme throughout.",
        },
        {
          question: "What should a student do after studying this lecture?",
          options: [
            "Ignore the material",
            "Review the key definitions",
            "Skip to the next topic without understanding",
            "Only memorize names",
          ],
          correct_answer: 1,
          explanation: "Reviewing key definitions helps consolidate understanding.",
        },
      ];

      const mockSummary = `This lecture titled "${lecture.title}" covers foundational concepts and important principles. The content provides an overview of the subject matter with clear explanations and examples. Students are encouraged to review the material thoroughly and apply the concepts discussed.`;

      const firstParagraph = lecture.content.slice(0, 500).trim() || "No content provided.";
      const mockExplanationEn = `The following is a direct excerpt from the lecture:\n\n"${firstParagraph}"\n\nThis section introduces the core ideas of the lecture. Pay close attention to the terminology and relationships described. Understanding these concepts will help you answer questions and apply the knowledge in practice.`;
      const mockExplanationAr = `فيما يلي مقتطف مباشر من المحاضرة:\n\n"${firstParagraph}"\n\nيقدم هذا القسم الأفكار الأساسية للمحاضرة. انتبه جيداً للمصطلحات والعلاقات الموصوفة. إن فهم هذه المفاهيم سيساعدك على الإجابة على الأسئلة وتطبيق المعرفة في الممارسة العملية.`;

      await supabase.from("processed_lectures").update({
        summary: mockSummary,
        explanation_en: mockExplanationEn,
        explanation_ar: mockExplanationAr,
        questions: mockQuestions,
        status: "done",
      }).eq("id", processedId);

      return new Response(JSON.stringify({ success: true, mode: "mock" }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Real OpenAI processing
    const prompt = `You are an expert study assistant. Analyze the following lecture content and produce structured study materials.

LECTURE TITLE: ${lecture.title}
LECTURE CONTENT:
${lecture.content.slice(0, 8000)}

Respond ONLY with valid JSON in this exact format:
{
  "summary": "A comprehensive 3-5 paragraph summary of the lecture covering all main points.",
  "explanation_en": "A detailed explanation that QUOTES EXACT TEXT from the lecture directly, then elaborates on each quoted passage. Format as paragraphs, each starting with an exact quote from the lecture in quotes, followed by explanation. Use \\n to separate paragraphs.",
  "explanation_ar": "The same explanation translated accurately to Arabic, keeping the exact English quotes in the text but translating the explanatory sentences to Arabic. Format with \\n between paragraphs.",
  "questions": [
    {
      "question": "Question text here?",
      "options": ["Option A", "Option B", "Option C", "Option D"],
      "correct_answer": 0,
      "explanation": "Why this answer is correct, referencing specific lecture content."
    }
  ]
}

Generate exactly 5 multiple choice questions based strictly on the lecture content.
The explanation_en MUST include direct quotes from the lecture text.`;

    const aiResponse = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${openaiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "gpt-4o-mini",
        messages: [{ role: "user", content: prompt }],
        temperature: 0.3,
        max_tokens: 4000,
        response_format: { type: "json_object" },
      }),
    });

    if (!aiResponse.ok) {
      const errText = await aiResponse.text();
      throw new Error(`OpenAI error: ${errText}`);
    }

    const aiData = await aiResponse.json();
    const rawContent = aiData.choices?.[0]?.message?.content;

    if (!rawContent) throw new Error("Empty response from AI");

    let parsed: {
      summary?: string;
      explanation_en?: string;
      explanation_ar?: string;
      questions?: unknown[];
    };

    try {
      parsed = JSON.parse(rawContent);
    } catch {
      throw new Error("Failed to parse AI JSON response");
    }

    const questions = Array.isArray(parsed.questions) ? parsed.questions : [];

    await supabase.from("processed_lectures").update({
      summary: parsed.summary || "",
      explanation_en: parsed.explanation_en || "",
      explanation_ar: parsed.explanation_ar || "",
      questions: questions,
      status: "done",
    }).eq("id", processedId);

    return new Response(JSON.stringify({ success: true }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (err) {
    console.error("process-lecture error:", err);
    const message = err instanceof Error ? err.message : "Unknown error";

    // Try to mark as error in DB
    try {
      const { processedId } = await (async () => {
        try {
          return await (req as Request & { json: () => Promise<{ processedId?: string }> }).json();
        } catch { return {}; }
      })();

      if (processedId) {
        const supabase = createClient(
          Deno.env.get("SUPABASE_URL")!,
          Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
        );
        await supabase.from("processed_lectures").update({
          status: "error",
          error_message: message,
        }).eq("id", processedId);
      }
    } catch { /* ignore */ }

    return new Response(JSON.stringify({ error: message }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
