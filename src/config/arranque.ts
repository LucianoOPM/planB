// Se carga con --preload antes del servidor compilado: sin conexión configurada el proceso no arranca.
import { urlBaseDeDatos } from "./entorno";

process.env.DATABASE_URL = urlBaseDeDatos(process.env);
