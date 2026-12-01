# DesignConia — nube opcional y autenticación (Supabase, plan gratuito)

La nube guarda **múltiples proyectos curriculares por usuario** en Supabase para
abrirlos desde cualquier dispositivo con sincronización automática en segundo
plano y aislamiento por RLS (`owner_id = auth.uid()`). Sin configurar esto, la
app sigue funcionando 100% en local.

## 1. Crear o actualizar el proyecto (5 minutos, gratis)

1. Crea una cuenta en [Supabase](https://supabase.com) y un proyecto nuevo
   (plan Free, región cercana).
2. En el panel del proyecto: **SQL Editor → New query**, pega y ejecuta el
   contenido de [`supabase/migraciones/002_multiproyectos.sql`](../supabase/migraciones/002_multiproyectos.sql).
   *(Si ya habías ejecutado `001_proyectos.sql`, la migración `002` actualiza la
   tabla de forma segura conservando cualquier proyecto guardado).*
3. En **Project Settings → Data API** y **API Keys** copia:
   - `Project URL` → `NEXT_PUBLIC_SUPABASE_URL`
   - `Publishable key` (o `anon public`) → `NEXT_PUBLIC_SUPABASE_ANON_KEY`

## 2. Configurar autenticación en Supabase Auth

1. En **Authentication → Sign In / Providers → Email**:
   - Activa **Enable Email provider** y **Confirm email** (recomendado).
   - Para registro abierto (cualquier docente puede crear cuenta), deja
     activado **Allow new users to sign up**. *(Si en el futuro quieres modo
     privado solo por invitación, desactívalo e invita usuarios desde
     Authentication → Users).*
2. En **Authentication → URL Configuration**:
   - Configura **Site URL** con tu URL pública (ej. `https://tu-app.vercel.app`).
   - Agrega esa URL y `https://tu-app.vercel.app/**` en **Redirect URLs** (para
     enlaces mágicos, confirmación de cuenta y recuperación de contraseña).

## 3. Variables de entorno

Añade a `.env.local` (o a las Environment Variables de Vercel):

```bash
NEXT_PUBLIC_SUPABASE_URL=https://tu-proyecto.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=tu-publishable-o-anon-key
```

## 4. Cómo funciona para el usuario

- **Modo libre o con cuenta:** cualquiera puede trabajar en local sin iniciar
  sesión, o pulsar **Entrar** en la barra superior para iniciar sesión con
  **correo y contraseña**, **crear cuenta**, pedir un **enlace mágico** o
  **recuperar contraseña**.
- **Múltiples proyectos y auto-guardado:** desde **Proyecto → Configuración → Cuenta y nube**
  se crean, abren, renombran o eliminan proyectos en la nube (hasta 10 MB por
  proyecto). Mientras haya un proyecto vinculado, los cambios se guardan solos
  tras ~2,5 s con detección de conflictos si se editó desde otro dispositivo.
- **Plan Free de Supabase:** pausa proyectos sin actividad durante 7 días; se
  reactivan desde el panel de Supabase sin pérdida de datos.
