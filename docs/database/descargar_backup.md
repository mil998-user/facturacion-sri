# 📥 Archivo de Base de Datos PostgreSQL Listo para Descarga

El archivo SQL completo con la estructura de tablas, índices y datos iniciales para PostgreSQL ha sido generado y colocado en tu proyecto:

* **Ruta del archivo:** `backup_facturacion_sri.sql`
* **Ubicación absoluta:** [backup_facturacion_sri.sql](file:///C:/Users/Usuario%20iTC/Documents/PROYECTOS%202026/FACTURACION%20SRI/backup_facturacion_sri.sql)

---

## 🚀 Cómo importar este archivo en tu Servidor PostgreSQL

### Opción 1: Mediante consola (psql)
```bash
# Si tienes PostgreSQL instalado en el VPS:
sudo -u postgres psql -d nombre_de_tu_bd -f backup_facturacion_sri.sql

# O mediante cadena de conexión remota (Neon / Supabase / VPS):
psql "postgresql://usuario:contraseña@host:5432/nombre_bd?sslmode=require" -f backup_facturacion_sri.sql
```

### Opción 2: Mediante interfaz gráfica (pgAdmin o DBeaver)
1. Conéctate a tu base de datos PostgreSQL.
2. Abre la herramienta **Query Tool** (Herramienta de Consultas).
3. Abre el archivo `backup_facturacion_sri.sql` o copia y pega su contenido.
4. Presiona **Ejecutar (F5)**.

---

## 🌐 Descarga directa desde el navegador (Endpoints habilitados)

También tienes habilitada la ruta en la propia aplicación:
* **Frontend:** `http://localhost:3000/api/admin/export-db`
* **Backend:** `http://localhost:4000/api/admin/export-db`
