import { obterRelatorioVendas } from "../services/RelatorioVendasService.js";

export async function listarVendasEvento(req, res, next) {
  const eventoId = Number(req.params.id);
  if (!Number.isInteger(eventoId) || eventoId < 1) {
    return res.status(400).json({
      sucesso: false,
      erro: "O identificador deve ser um inteiro positivo.",
    });
  }

  try {
    const dados = await obterRelatorioVendas(eventoId, req.usuario);
    if (!dados) {
      return res.status(404).json({
        sucesso: false,
        erro: "Evento não encontrado.",
      });
    }
    return res.status(200).json({ sucesso: true, dados });
  } catch (erro) {
    return next(erro);
  }
}
