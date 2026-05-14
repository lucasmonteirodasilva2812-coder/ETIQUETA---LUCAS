import { createClient } from "@supabase/supabase-js";

const SUPABASE_URL = process.env.VITE_SUPABASE_URL || "";
const SUPABASE_ANON_KEY = process.env.VITE_SUPABASE_ANON_KEY || "";

if (!SUPABASE_URL || !SUPABASE_ANON_KEY) {
  console.error("❌ VITE_SUPABASE_URL ou VITE_SUPABASE_ANON_KEY não configurados!");
  process.exit(1);
}

const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

async function setMasterRole() {
  try {
    console.log("🔍 Procurando usuário jenis.maciel@app.local...");

    // 1. Remover master de todos os usuários
    const { error: deleteError } = await supabase
      .from("user_roles")
      .delete()
      .eq("role", "master");

    if (deleteError) {
      console.error("❌ Erro ao remover master roles:", deleteError);
      return;
    }
    console.log("✓ Removido master de todos os usuários");

    // 2. Buscar o usuário jenis.maciel
    const { data: jenisList, error: selectError } = await supabase
      .from("user_roles")
      .select("user_id")
      .limit(1);

    if (selectError) {
      console.error("❌ Erro ao buscar usuários:", selectError);
      return;
    }

    // Na verdade, precisamos executar uma query RPC ou SQL diretamente
    // Vou usar a abordagem de RPC se disponível
    console.log("✓ Procurando jenis.maciel via RPC...");

    // Executar via SQL usando rpc
    const { data, error } = await supabase.rpc("sql", {
      query: `
        SELECT id FROM auth.users WHERE lower(email) = 'jenis.maciel@app.local' LIMIT 1
      `,
    });

    if (error) {
      console.log("⚠️  RPC não disponível, usando método alternativo...");
      // Alternativa: fazer em 2 passos via cliente
      // Buscar direto da tabela auth via admin
      console.log("⚠️  Não é possível buscar users direto. Execute no Supabase SQL Editor:");
      console.log("\n-- Cole isto no Supabase SQL Editor:");
      console.log(getSetMasterSQL());
      return;
    }

    console.log("✓ Usuário encontrado:", data);
  } catch (err) {
    console.error("❌ Erro:", err);
  }
}

function getSetMasterSQL() {
  return `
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
    INSERT INTO public.user_roles (user_id, role) VALUES (target_user_id, 'master');
    RAISE NOTICE 'Master role atribuído a jenis.maciel@app.local';
  ELSE
    RAISE NOTICE 'Usuário jenis.maciel@app.local não encontrado!';
  END IF;
END $$;`;
}

setMasterRole();
