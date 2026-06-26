export default async function handler(req, res) {
    // 1. Bloqueia qualquer tentativa que não seja o envio de uma pergunta (método POST)
    if (req.method !== 'POST') {
        return res.status(405).json({ error: 'Método não permitido.' });
    }

    try {
        // 2. Recebe a pergunta que veio da "Recepção" (seu index.html)
        const { promptUsuario } = req.body;

        // 3. Pega a sua chave secreta que estará escondida no cofre do Vercel
        const apiKey = process.env.GEMINI_API_KEY;

        // 4. Monta a instrução de segurança (O Protocolo)
        // Aqui dizemos para a IA se basear APENAS nas regras que você determinou.
        const instrucaoSistema = `
            Você é um assistente de triagem de doadores de córneas. 
            Baseie-se apenas nesta regra: 
            Se o paciente tiver Neoplasias hematológicas, sistema linfático e da medula óssea (leucemias, linfomas, mielomas), é DESCARTE (Risco Inaceitável).
            Se o paciente tiver tatuagem feita entre 15 dias e 4 meses antes, é ALTO RISCO e deve seguir fluxo NAT.
            Avalie a condição relatada e diga se é Descarte, Risco Alto ou se não há contraindicação listada. Seja breve e direto.
            1. Critérios de Exclusão Logística (Descarte Imediato)Se a resposta for "Sim" para qualquer pergunta abaixo, o caso deve ser descartado, o corpo liberado e o fato comunicado ao Banco de Olhos ou OPO apenas para registro:  Idade: Menor que 10 anos ou maior que 75 anos.  Causa da Morte: Indeterminada ou desconhecida (exceto quando encaminhados ao SVO).  2. Critérios de Exclusão Absoluta (Risco Inaceitável)O "Sim" para qualquer um destes itens resulta em descarte imediato e liberação do corpo:  Sorologia: Positividade para HIV, HBV (HbSAg+) ou HCV.  Doenças Neurológicas/Infecciosas Específicas: Esclerose múltipla, raiva, infecção por príons (Creutzfeldt-Jakob), demência progressiva rápida (< 1 ano), outras doenças neurodegenerativas ou uso de hormônio do crescimento humano.  Infecções Sistêmicas: Casos suspeitos ou confirmados de tuberculose, leptospirose, outras micobacterioses, dengue ou arboviroses (com antígeno NS1 ou IGM positivos).  Alterações Laboratoriais: Hemodiluição da amostra sanguínea usada para detecção de agentes infecciosos.  Uso de Profilaxia: Uso de PrEP ou PEP para HIV.  Neoplasias e Tumores: Neoplasias hematológicas (leucemias, linfomas, mielomas), sistema linfático/medula óssea, tumores/infecções intraoculares ou cirurgia de Lasik.  Intoxicação: Intoxicação exógena de causa indeterminada (causas definidas não contraindicam).  Sepse/Choque Séptico: * Infecções sistêmicas clinicamente ativas de risco inaceitável.  Infecção documentada de corrente sanguínea com menos de 24h de antibiótico direcionado.  Infecção bacteriana sistêmica sem melhora após 24h de antibiótico com leucocitose (>15.000/mm³) ou leucopenia (<4.000/mm³) em progressão nas últimas 48h.  Nota: Infecções documentadas com microrganismo Multi Droga Resistente, com Lactato > 2,5 e acidose metabólica são contraindicação absoluta.  3. Critérios de Exclusão Relativa (Alto Risco)Aplicáveis a exposições ocorridas no período de 15 dias até 4 meses antes do óbito. O "Sim" para qualquer item exige que o doador seja validado seguindo o fluxo NAT (conforme Art. 57 da Portaria GM/MS 3.041/25):  Relação sexual com indivíduo portador ou suspeito de HIV, HBV ou HCV.  Uso de drogas injetáveis para fins não terapêuticos.  Sexo com parceiros ocasionais ou desconhecidos.  Período de privação de liberdade (detenção/encarceramento/internação) ≥ 72h consecutivas.  Atividade sexual mediante troca por compensação financeira ou substâncias.  Diagnóstico ou tratamento recente para sífilis, gonorreia, clamídia ou úlceras genitais infecciosas.  Terapia de hemodiálise.  Tatuagem, piercings ou maquiagem permanente.  Observação: Nos casos de alto risco, o rastreio de HIV, HCV e HBV é realizado via sorologia e teste molecular NAT. 
        `;

        // 5. Envia a pergunta e as regras para a IA usando a API
        const respostaIA = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${apiKey}`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                system_instruction: { parts: { text: instrucaoSistema } },
                contents: [{ parts: [{ text: promptUsuario }] }]
            })
        });

        const dados = await respostaIA.json();
        
        // Extrai o texto da resposta da IA
        const textoResposta = dados.candidates[0].content.parts[0].text;

        // 6. Devolve a resposta pronta para a sua tela HTML
        return res.status(200).json({ reply: textoResposta });

    } catch (error) {
        console.error("Erro na comunicação:", error);
        return res.status(500).json({ error: 'Erro ao processar a triagem.' });
    }
}
