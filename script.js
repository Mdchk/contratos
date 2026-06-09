const PDF_MODELO = "Contrato_Emprestimo_DigieCred.pdf";
const ASSINATURA = "assinatura_digiecred.png";

function limparNomeArquivo(texto) {
  return (texto || "cliente")
    .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
}

function somenteValor(valor) {
  return (valor || "").replace(/R\$/gi, "").trim();
}

function dataPorExtenso(value) {
  if (!value) {
    const hoje = new Date();
    return hoje.toLocaleDateString("pt-BR", { day: "2-digit", month: "long", year: "numeric" });
  }
  const [ano, mes, dia] = value.split("-");
  const data = new Date(Number(ano), Number(mes) - 1, Number(dia));
  return data.toLocaleDateString("pt-BR", { day: "2-digit", month: "long", year: "numeric" });
}

function drawTop(page, text, x, topY, size, font, color, maxWidth = null) {
  if (!text) return;
  let finalSize = size;
  if (maxWidth) {
    while (font.widthOfTextAtSize(String(text), finalSize) > maxWidth && finalSize > 6) {
      finalSize -= 0.4;
    }
  }
  const y = page.getHeight() - topY;
  page.drawText(String(text), { x, y, size: finalSize, font, color });
}

function whiteTop(page, x, topY, width, height) {
  const y = page.getHeight() - topY - height;
  page.drawRectangle({
    x,
    y,
    width,
    height,
    color: PDFLib.rgb(1, 1, 1),
    borderWidth: 0
  });
}

async function gerarContrato(dados) {
  const pdfBytesModelo = await fetch(PDF_MODELO).then(r => r.arrayBuffer());
  const assinaturaBytes = await fetch(ASSINATURA).then(r => r.arrayBuffer());

  const pdfDoc = await PDFLib.PDFDocument.load(pdfBytesModelo);
  const font = await pdfDoc.embedFont(PDFLib.StandardFonts.Helvetica);
  const assinatura = await pdfDoc.embedPng(assinaturaBytes);

  const black = PDFLib.rgb(0.12, 0.12, 0.12);
  const pages = pdfDoc.getPages();
  const p1 = pages[0];
  const p2 = pages[1];
  const p3 = pages[2];

  const cidadeUf = [dados.CIDADE, dados.UF].filter(Boolean).join("/");
  const valorEmprestimo = somenteValor(dados.VALOR_EMPRESTIMO);
  const valorParcela = somenteValor(dados.VALOR_PARCELA);
  const dataContrato = dataPorExtenso(dados.DATA_CONTRATO);

  // Página 1 - Dados do cliente
  drawTop(p1, dados.NOME_CLIENTE, 150, 265, 8.5, font, black, 260);
  drawTop(p1, dados.NACIONALIDADE, 150, 292, 8.5, font, black, 160);
  drawTop(p1, dados.PROFISSAO, 370, 292, 8.5, font, black, 150);
  drawTop(p1, dados.ESTADO_CIVIL, 150, 319, 8.5, font, black, 160);
  drawTop(p1, dados.RG, 370, 319, 8.5, font, black, 150);
  drawTop(p1, dados.CPF, 150, 347, 8.5, font, black, 160);
  drawTop(p1, dados.WHATSAPP, 370, 347, 8.5, font, black, 150);
  drawTop(p1, dados.ENDERECO, 150, 374, 8.5, font, black, 340);
  drawTop(p1, dados.BAIRRO, 150, 419, 8.5, font, black, 160);
  drawTop(p1, cidadeUf, 370, 419, 8.5, font, black, 160);
  drawTop(p1, dados.CEP, 150, 446, 8.5, font, black, 160);

  // Página 1 - Valor e banco
  whiteTop(p1, 456, 589, 56, 18);
  drawTop(p1, valorEmprestimo, 456, 602, 8.5, font, black, 55);
  drawTop(p1, dados.VALOR_EXTENSO, 118, 619, 8.5, font, black, 250);
  drawTop(p1, dados.BANCO, 150, 760, 8.5, font, black, 160);
  drawTop(p1, dados.AGENCIA, 393, 760, 8.5, font, black, 150);

  // Página 2 - Dados bancários
  drawTop(p2, dados.CONTA, 150, 68, 8.5, font, black, 160);
  drawTop(p2, dados.CHAVE_PIX, 150, 123, 8.5, font, black, 250);

  // Marca tipo de conta com X dentro do parêntese, sem escrever por cima do contrato
  if ((dados.TIPO_CONTA || "").toLowerCase().includes("corrente")) {
    drawTop(p2, "X", 394, 88, 8, font, black);
  } else if ((dados.TIPO_CONTA || "").toLowerCase().includes("poup")) {
    drawTop(p2, "X", 462, 88, 8, font, black);
  }

  // Página 2 - Parcelas, valor da parcela e data
  whiteTop(p2, 168, 176, 92, 20);
  drawTop(p2, dados.QTD_PARCELAS, 172, 190, 9, font, black, 70);

  whiteTop(p2, 416, 176, 55, 20);
  drawTop(p2, valorParcela, 420, 190, 9, font, black, 50);

  whiteTop(p2, 56, 722, 180, 22);
  drawTop(p2, `São Paulo, ${dataContrato}.`, 56, 737, 9, font, black, 180);

  // Página 3 - Assinatura da empresa e CPF do contratante
  const sigDims = assinatura.scale(0.42);
  p3.drawImage(assinatura, {
    x: 116,
    y: p3.getHeight() - 143,
    width: sigDims.width,
    height: sigDims.height
  });
  drawTop(p3, dados.CPF, 360, 164, 8.5, font, black, 140);

  const finalBytes = await pdfDoc.save();
  const blob = new Blob([finalBytes], { type: "application/pdf" });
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
  } catch (err) {
    console.error(err);
    status.textContent = "Erro ao gerar contrato. Verifique se todos os arquivos estão no GitHub.";
  } finally {
    btn.disabled = false;
  }
});
