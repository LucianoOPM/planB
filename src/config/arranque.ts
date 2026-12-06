// Se carga con --preload antes del servidor compilado: sin conexión configurada el proceso no arranca.
import { exigirConexion } from "./entorno";

exigirConexion(process.env);
