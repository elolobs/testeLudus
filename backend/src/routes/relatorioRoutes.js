import { Router } from "express";
import { listarVendasEvento } from "../controllers/RelatorioVendasController.js";
import {
  autenticar,
  autorizarPerfis,
} from "../middlewares/AuthMiddleware.js";

const router = Router();

router.get(
  "/eventos/:id/vendas",
  autenticar,
  autorizarPerfis("ORGANIZADOR", "ADMIN"),
  listarVendasEvento,
);

export default router;
