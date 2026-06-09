const PDF_MODELO = "Contrato_DigieCred_Campos_Editaveis.pdf";

function formatarDataBR(value) {
  if (!value) {
    const hoje = new Date();
    return hoje.toLocaleDateString("pt-BR", { day: "2-digit", month: "long", year: "numeric" });
  }
  const [ano, mes, dia] = value.split("-");
  const data = new Date(Number(ano), Number(mes) - 1, Number(dia));
  return data.toLocaleDateString("pt-BR", { day: "2-digit", month: "long", year: "numeric" });
}

function limparNomeArquivo(texto) {
  return (texto || "cliente")
    .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
}

function valorComRS(valor) {
  const v = (valor || "").trim();
  if (!v) return "";
  return v.startsWith("R$") ? v : "R$ " + v;
}

async function gerarContrato(dados) {
  const existingPdfBytes = await fetch(PDF_MODELO).then(res => res.arrayBuffer());
  const pdfDoc = await PDFLib.PDFDocument.load(existingPdfBytes);
  const form = pdfDoc.getForm();

  const cidadeUf = [dados.CIDADE, dados.UF].filter(Boolean).join("/");
  const dataContrato = formatarDataBR(dados.DATA_CONTRATO);

  const campos = {
    NOME_CLIENTE: dados.NOME_CLIENTE,
    NACIONALIDADE: dados.NACIONALIDADE,
    PROFISSAO: dados.PROFISSAO,
    ESTADO_CIVIL: dados.ESTADO_CIVIL,
    RG: dados.RG,
    CPF: dados.CPF,
    WHATSAPP: dados.WHATSAPP,
    ENDERECO: dados.ENDERECO,
    BAIRRO: dados.BAIRRO,
    CIDADE_UF: cidadeUf,
    CEP: dados.CEP,
    VALOR_EMPRESTIMO: valorComRS(dados.VALOR_EMPRESTIMO),
    VALOR_EXTENSO: dados.VALOR_EXTENSO,
    QTD_PARCELAS: dados.QTD_PARCELAS,
    VALOR_PARCELA: valorComRS(dados.VALOR_PARCELA),
    BANCO: dados.BANCO,
    AGENCIA: dados.AGENCIA,
    CONTA: dados.CONTA,
    TIPO_CONTA: dados.TIPO_CONTA,
    CHAVE_PIX: dados.CHAVE_PIX,
    DATA_CONTRATO: dataContrato
  };

  for (const [nome, valor] of Object.entries(campos)) {
    try {
      const campo = form.getTextField(nome);
      campo.setText(valor || "");
    } catch (e) {
      // Campo inexistente no PDF: ignora para não travar o sistema.
    }
  }

  // Trava os campos no PDF final, deixando pronto para impressão/assinatura.
  form.flatten();

  const pdfBytes = await pdfDoc.save();
  const blob = new Blob([pdfBytes], { type: "application/pdf" });
  const url = URL.createObjectURL(blob);

  const a = document.createElement("a");
  a.href = url;
  a.download = `Contrato_${limparNomeArquivo(dados.NOME_CLIENTE)}.pdf`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

document.getElementById("contractForm").addEventListener("submit", async (event) => {
  event.preventDefault();

  const btn = document.getElementById("btnGerar");
  const status = document.getElementById("status");
  btn.disabled = true;
  status.textContent = "Gerando contrato...";

  try {
    const formData = new FormData(event.target);
    const dados = Object.fromEntries(formData.entries());
    await gerarContrato(dados);
    status.textContent = "Contrato gerado com sucesso.";
  } catch (error) {
    console.error(error);
    status.textContent = "Erro ao gerar contrato. Verifique se o PDF modelo está na mesma pasta do site.";
  } finally {
    btn.disabled = false;
  }
});