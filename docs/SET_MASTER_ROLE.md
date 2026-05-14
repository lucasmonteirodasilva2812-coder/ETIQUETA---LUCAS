# 🔐 Configurar jenis.maciel como Único Master

## 📋 Status Atual
- jenis.maciel@app.local está com role "admin"
- Precisa ser alterado para "master"

## ✅ Como Fazer

### Opção 1: Via Supabase Dashboard (RECOMENDADO)

1. Acesse: https://supabase.com/dashboard
2. Selecione seu projeto "ETIQUETA"
3. Vá para **SQL Editor** (ícone de banco de dados)
4. Cole o código abaixo e clique em **RUN**:

```sql
-- Remover master de TODOS os usuários
DELETE FROM public.user_roles WHERE role = 'master';

-- Adicionar master APENAS a jenis.maciel@app.local
DO $$
DECLARE
  target_user_id uuid;
BEGIN
  SELECT u.id
  INTO target_user_id
  FROM auth.users u
  WHERE lower(u.email) = 'jenis.maciel@app.local'
  LIMIT 1;

  IF target_user_id IS NOT NULL THEN
    DELETE FROM public.user_roles WHERE user_id = target_user_id;
    INSERT INTO public.user_roles (user_id, role)
    VALUES (target_user_id, 'master');
    RAISE NOTICE 'Master role atribuído com sucesso!';
  ELSE
    RAISE NOTICE 'Erro: Usuário jenis.maciel@app.local não encontrado!';
  END IF;
END $$;
```

### Opção 2: Via Lovable
1. Acesse seu projeto no Lovable
2. Vá para **Database Migrations**
3. A migração `20260510120000_ensure_single_master.sql` estará presente
4. Clique em **Deploy** ou **Run**

## 📊 Verificar Resultado

Após executar, rode esta query para confirmar:

```sql
SELECT u.email, STRING_AGG(ur.role, ', ') as roles 
FROM auth.users u
LEFT JOIN public.user_roles ur ON u.id = ur.user_id
WHERE lower(u.email) IN (
  'jenis.maciel@app.local',
  'guilherme.silva@app.local',
  'lucas.monteiro@app.local'
)
GROUP BY u.id, u.email
ORDER BY u.email;
```

**Resultado esperado:**
```
Email                          | Roles
-------------------------------|-------
guilherme.silva@app.local      | user
jenis.maciel@app.local         | master
lucas.monteiro@app.local       | admin
```

## 🔄 Recarregar o App

Após executar a migração:
1. Faça logout do app
2. Feche a aba do navegador
3. Acesse novamente
4. Faça login com jenis.maciel@app.local
5. Deve aparecer o badge **MASTER** (coroa 👑) ao lado do nome

## 🎯 O que Mudará

✅ jenis.maciel verá: `jenis.maciel - 👑 MASTER`  
✅ Acesso total a todas as funcionalidades  
✅ Permissão para designar admin e conferente  
✅ Remoção de master de outros usuários  

---

**Dúvidas?** Verifique os logs do console ao fazer login.
