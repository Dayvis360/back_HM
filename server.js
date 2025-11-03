import express from "express";
import cors from "cors";
import { createClient } from "@supabase/supabase-js";

const app = express();
app.use(cors());
app.use(express.json());

//Cliente Supabase con SERVICE ROLE (solo backend)
const supabase = createClient(
  "https://gmqeqstbgikpxgpaxnif.supabase.co",
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImdtcWVxc3RiZ2lrcHhncGF4bmlmIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc0OTY2MDMwNCwiZXhwIjoyMDY1MjM2MzA0fQ.5pH_DQdx_YQMw5LnSRBM4vrHfgoU4tBhS-6eDqM5jcU" // ⚠️ muy importante usar esta!
);

// ✅ REGISTRO
app.post("/register", async (req, res) => {
  const { email, password, nombre } = req.body;

  const { data, error } = await supabase.auth.admin.createUser({
    email,
    password
  });

  if (error) return res.status(400).json({ error: error.message });

  const { error: error2 } = await supabase.from("usuarios").insert([
    {
      auth_user_id: data.user.id,
      email,
      nombre,
      saldo: 0
    }
  ]);

  if (error2) return res.status(400).json({ error: error2.message });

  res.json({ success: true });
});

// ✅ TRANSFERENCIA SEGURA
app.post("/transfer", async (req, res) => {
  const { fromId, toId, amount } = req.body;

  if (amount <= 0) {
    return res.status(400).json({ error: "Monto inválido" });
  }

  // Obtener saldos
  const { data: origen } = await supabase
    .from("usuarios")
    .select("*")
    .eq("auth_user_id", fromId)
    .single();

  if (!origen || origen.saldo < amount) {
    return res.status(400).json({ error: "Saldo insuficiente" });
  }

  const { data: destino } = await supabase
    .from("usuarios")
    .select("*")
    .eq("auth_user_id", toId)
    .single();

  if (!destino) return res.status(404).json({ error: "Destino no existe" });

  // Actualizar saldos
  await supabase.rpc("actualizar_saldo", {
    usuario_id: fromId,
    cambio: -amount
  });

  await supabase.rpc("actualizar_saldo", {
    usuario_id: toId,
    cambio: amount
  });

  // Registrar movimiento
  await supabase.from("transferencias").insert([
    { emisor: fromId, receptor: toId, monto: amount }
  ]);

  res.json({ success: true });
});

app.listen(3000, () => console.log("✅ Backend corriendo en http://localhost:3000"));
