export default async function handler(req, res) {
    if (req.method !== 'POST') {
        return res.status(405).json({ error: 'Método não permitido.' });
    }

    try {
        const { promptUsuario } = req.body;
        const apiKey = process.env.GEMINI_API_KEY;

        // ✅ Valida se a chave foi configurada
        if (!apiKey) {
            return res.status(500).json({ error: 'Chave API não configurada no Vercel.' });
        }

        const instrucaoSistema = `Você é um assistente técnico especializado na triagem de doadores de córneas conforme o protocolo da Central de Transplantes de Pernambuco (CET/PE).
    
    BASE DE CONHECIMENTO (CRITÉRIOS):
    1. EXCLUSÃO LOGÍSTICA: Idade < 10 ou > 75 anos; Causa da morte indeterminada (exceto SVO).
    2. EXCLUSÃO ABSOLUTA (Risco Inaceitável): 
       - Sorologia: HIV, HBV, HCV.
       - Doenças: Esclerose múltipla, Raiva, Príons, Demência progressiva, doenças neurodegenerativas.
       - Infecções: Tuberculose, Leptospirose, Micobacterioses, Dengue/Arboviroses (NS1/IGM+).
       - Outros: Neoplasias hematológicas (leucemia, linfoma, mieloma), tumores intraoculares, Lasik, uso de hormônio de crescimento, uso de PrEP/PEP HIV, intoxicação indeterminada.
       - Sepse: Infecções sistêmicas ativas com risco inaceitável, falha terapêutica antibiótica após 24h, leucocitose >15.000 ou leucopenia <4.000 em progressão.
    3. EXCLUSÃO RELATIVA (Alto Risco - últimos 4 meses): Sexo de risco, drogas injetáveis, privação de liberdade >72h, tatuagem/piercing, hemodiálise, sífilis/gonorreia/clamídia.

    INSTRUÇÕES: Analise a condição relatada. 
    - Se for EXCLUSÃO LOGÍSTICA ou ABSOLUTA: Responda "❌ DESCARTE - [Motivo]".
    - Se for EXCLUSÃO RELATIVA: Responda "⚠️ RISCO ALTO - [Motivo]. Encaminhar para fluxo NAT."
    - Se não for contraindicado: "✅ Não há contraindicação absoluta descrita no protocolo."
`;

        // ✅ Formato correto para Gemini
        const respostaIA = await fetch(
            `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${apiKey}`,
            {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    system_instruction: instrucaoSistema,  // ✅ Texto direto, não objeto
                    contents: [
                        {
                            parts: [{ text: promptUsuario }]
                        }
                    ]
                })
            }
        );

        // ✅ Valida a resposta da API
        if (!respostaIA.ok) {
            const erro = await respostaIA.json();
            console.error("Erro da API Gemini:", erro);
            return res.status(respostaIA.status).json({ 
                error: `Erro da API: ${erro.error?.message || 'Desconhecido'}` 
            });
        }

        const dados = await respostaIA.json();
        
        // ✅ Validação extra
        if (!dados.candidates || !dados.candidates[0]?.content?.parts?.[0]?.text) {
            console.error("Resposta inesperada:", dados);
            return res.status(500).json({ error: 'Formato de resposta inválido.' });
        }

        const textoResposta = dados.candidates[0].content.parts[0].text;
        return res.status(200).json({ reply: textoResposta });

    } catch (error) {
        console.error("Erro na comunicação:", error);
        return res.status(500).json({ error: `Erro ao processar: ${error.message}` });
    }
}
