require("dotenv").config();
const { createClient } = require("@supabase/supabase-js");

const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY
);

async function main() {
  const { data, error } = await supabase
    .from(process.env.SUPABASE_TABLE || "retailcrm_orders")
    .select("*")
    .limit(1);

  console.log("data:", data);
  console.log("error:", error);
}

main().catch((err) => {
  console.error("catch:", err);
});