# Proyecto-ESDIB-26-27
Proyecto conjunto entre SJO y ESDIB

## Ejecutar la web con el backend

El backend sirve esta carpeta en la raíz y expone la API en el mismo origen. Para
que la comprobación de conexión con MongoDB funcione, inicia la web desde
Express, no abriendo `index.html` directamente:

```powershell
cd Backend
npm install
npm run dev
```

Después abre `http://localhost:4000`. El backend necesita las variables de
entorno configuradas en `Backend/.env`. La portada comprueba la conexión con
`GET /api/health`; no muestra datos de la base de datos ni implementa todavía
inicio de sesión.
