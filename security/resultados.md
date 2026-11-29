# Análisis de seguridad — Shop Project

## Pruebas realizadas

| Prueba | Endpoint | Resultado esperado | Resultado obtenido | Estado |
|---|---|---|---|---|
| Acceso sin token | GET /cart/me | 401/403 | 403 | ✅ |
| Usuario normal en ruta admin | GET /dashboard/stats | 403 | 403 | ✅ |
| Eliminar último admin | DELETE /users/{id} | 409 | 409 | ✅ |
| Token inválido | GET /cart/me | 401/403 | 403 | ✅ |
| HTTP redirige a HTTPS | GET http://incifox.org | 200 vía HTTPS | 200 | ✅ |

## Medidas implementadas

| Medida | Implementación |
|---|---|
| Autenticación | JWT con expiración de 1 hora |
| Contraseñas | BCrypt con sal aleatoria |
| Transporte | HTTPS via Cloudflare |
| Autorización | Roles ROLE_USER y ROLE_ADMIN |
| Protección admin | Validación del último admin activo |
| CORS | Orígenes permitidos configurados explícitamente |
| Credenciales | Variables de entorno, nunca en código fuente |
