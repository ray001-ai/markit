"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase";

type Settings = {
  id: string;
  activation_fee: number;
  currency: string;
  orange_money_code: string;
  orange_money_name: string;
  afrimoney_code: string;
  afrimoney_name: string;
  is_active: boolean;
};

const EMPTY_SETTINGS: Settings = {
  id: "",
  activation_fee: 0,
  currency: "SLE",
  orange_money_code: "",
  orange_money_name: "Orange Money",
  afrimoney_code: "",
  afrimoney_name: "Afrimoney",
  is_active: true,
};

export default function ActivationSettingsPage() {
  const supabase = createClient();

  const [settings, setSettings] =
    useState<Settings>(EMPTY_SETTINGS);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    loadSettings();
  }, []);

  async function loadSettings() {
    setLoading(true);
    setError("");

    const { data, error } = await supabase
      .from("seller_activation_settings")
      .select(
        "id, activation_fee, currency, orange_money_code, orange_money_name, afrimoney_code, afrimoney_name, is_active"
      )
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (error) {
      console.error("Failed to load activation settings:", error);
      setError(error.message);
      setLoading(false);
      return;
    }

    if (data) {
      setSettings({
        id: data.id,
        activation_fee: Number(data.activation_fee ?? 0),
        currency: data.currency ?? "SLE",
        orange_money_code:
          data.orange_money_code ?? "",
        orange_money_name:
          data.orange_money_name ?? "Orange Money",
        afrimoney_code:
          data.afrimoney_code ?? "",
        afrimoney_name:
          data.afrimoney_name ?? "Afrimoney",
        is_active: data.is_active ?? true,
      });
    }

    setLoading(false);
  }

  function updateSetting<K extends keyof Settings>(
    key: K,
    value: Settings[K]
  ) {
    setSettings((current) => ({
      ...current,
      [key]: value,
    }));

    setMessage("");
    setError("");
  }

  async function saveSettings() {
    setSaving(true);
    setMessage("");
    setError("");

    try {
      if (!settings.orange_money_code.trim()) {
        throw new Error(
          "Please enter the Orange Money payment code."
        );
      }

      if (!settings.afrimoney_code.trim()) {
        throw new Error(
          "Please enter the Afrimoney payment code."
        );
      }

      if (settings.activation_fee < 0) {
        throw new Error(
          "Activation fee cannot be negative."
        );
      }

      const payload = {
        activation_fee: Number(
          settings.activation_fee
        ),
        currency: settings.currency,
        orange_money_code:
          settings.orange_money_code.trim(),
        orange_money_name:
          settings.orange_money_name.trim() ||
          "Orange Money",
        afrimoney_code:
          settings.afrimoney_code.trim(),
        afrimoney_name:
          settings.afrimoney_name.trim() ||
          "Afrimoney",
        is_active: settings.is_active,
        updated_at: new Date().toISOString(),
      };

      let result;

      if (settings.id) {
        result = await supabase
          .from("seller_activation_settings")
          .update(payload)
          .eq("id", settings.id)
          .select()
          .single();
      } else {
        result = await supabase
          .from("seller_activation_settings")
          .insert(payload)
          .select()
          .single();
      }

      if (result.error) {
        throw new Error(result.error.message);
      }

      if (result.data) {
        setSettings({
          id: result.data.id,
          activation_fee: Number(
            result.data.activation_fee ?? 0
          ),
          currency:
            result.data.currency ?? "SLE",
          orange_money_code:
            result.data.orange_money_code ?? "",
          orange_money_name:
            result.data.orange_money_name ??
            "Orange Money",
          afrimoney_code:
            result.data.afrimoney_code ?? "",
          afrimoney_name:
            result.data.afrimoney_name ??
            "Afrimoney",
          is_active:
            result.data.is_active ?? true,
        });
      }

      setMessage(
        "Activation settings saved successfully."
      );
    } catch (err) {
      console.error("Failed to save settings:", err);

      setError(
        err instanceof Error
          ? err.message
          : "Failed to save activation settings."
      );
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <div className="text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-[#111111] text-sm font-black text-white">
            M
          </div>

          <p className="mt-4 text-sm font-black">
            Loading settings...
          </p>

          <p className="mt-1 text-[10px] text-[#999999]">
            Connecting to Markit configuration.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl space-y-8">
      {/* HEADER */}
      <div>
        <p className="text-[10px] font-black uppercase tracking-[0.2em] text-[#ff5a2a]">
          Platform Configuration
        </p>

        <h2 className="mt-2 text-3xl font-black tracking-[-0.04em] sm:text-4xl">
          Activation Settings
        </h2>

        <p className="mt-2 max-w-2xl text-sm leading-6 text-[#777777]">
          Manage the one-time seller activation fee and
          the payment information sellers use to activate
          their accounts.
        </p>
      </div>

      {/* STATUS */}
      <section
        className={`rounded-2xl border p-5 ${
          settings.is_active
            ? "border-[#d8eee2] bg-[#f4fbf7]"
            : "border-[#ffd9d0] bg-[#fff7f4]"
        }`}
      >
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-4">
            <div
              className={`flex h-11 w-11 items-center justify-center rounded-xl text-sm font-black text-white ${
                settings.is_active
                  ? "bg-[#16734a]"
                  : "bg-[#d94318]"
              }`}
            >
              {settings.is_active ? "✓" : "×"}
            </div>

            <div>
              <p className="text-xs font-black">
                Seller Activation
              </p>

              <p className="mt-1 text-[10px] text-[#777777]">
                {settings.is_active
                  ? "Seller activation payments are currently enabled."
                  : "Seller activation payments are currently disabled."}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() =>
              updateSetting(
                "is_active",
                !settings.is_active
              )
            }
            className={`relative h-7 w-12 rounded-full transition ${
              settings.is_active
                ? "bg-[#16734a]"
                : "bg-[#cccccc]"
            }`}
            aria-label="Toggle seller activation"
          >
            <span
              className={`absolute top-1 h-5 w-5 rounded-full bg-white shadow transition ${
                settings.is_active
                  ? "left-6"
                  : "left-1"
              }`}
            />
          </button>
        </div>
      </section>

      {/* ACTIVATION FEE */}
      <section className="overflow-hidden rounded-2xl border border-black/5 bg-white shadow-sm">
        <div className="border-b border-black/5 p-5 sm:p-6">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#111111] text-sm font-black text-white">
              $
            </div>

            <div>
              <h3 className="text-sm font-black">
                One-Time Activation Fee
              </h3>

              <p className="mt-1 text-[10px] text-[#999999]">
                The amount a seller must pay to activate
                their seller account.
              </p>
            </div>
          </div>
        </div>

        <div className="grid gap-5 p-5 sm:p-6 md:grid-cols-[1fr_180px]">
          <div>
            <label className="mb-2 block text-[10px] font-black uppercase tracking-wider text-[#777777]">
              Activation Fee
            </label>

            <input
              type="number"
              min="0"
              value={settings.activation_fee}
              onChange={(event) =>
                updateSetting(
                  "activation_fee",
                  Number(event.target.value)
                )
              }
              className="h-12 w-full rounded-xl border border-black/10 bg-[#f7f7f5] px-4 text-sm font-black outline-none transition focus:border-[#ff5a2a]"
            />

            <p className="mt-2 text-[9px] text-[#999999]">
              This fee is charged once when a seller
              activates their seller account.
            </p>
          </div>

          <div>
            <label className="mb-2 block text-[10px] font-black uppercase tracking-wider text-[#777777]">
              Currency
            </label>

            <select
              value={settings.currency}
              onChange={(event) =>
                updateSetting(
                  "currency",
                  event.target.value
                )
              }
              className="h-12 w-full rounded-xl border border-black/10 bg-[#f7f7f5] px-4 text-sm font-black outline-none focus:border-[#ff5a2a]"
            >
              <option value="SLE">SLE</option>
              <option value="USD">USD</option>
            </select>
          </div>
        </div>

        {/* FEE PREVIEW */}
        <div className="mx-5 mb-5 rounded-xl bg-[#111111] p-5 text-white sm:mx-6 sm:mb-6">
          <p className="text-[9px] font-bold uppercase tracking-wider text-white/50">
            Seller will pay
          </p>

          <p className="mt-1 text-2xl font-black">
            {settings.currency}{" "}
            {Number(
              settings.activation_fee || 0
            ).toLocaleString()}
          </p>

          <p className="mt-1 text-[9px] text-white/50">
            One-time seller activation fee
          </p>
        </div>
      </section>

      {/* ORANGE MONEY */}
      <section className="overflow-hidden rounded-2xl border border-black/5 bg-white shadow-sm">
        <div className="border-b border-black/5 p-5 sm:p-6">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#ff7900] text-sm font-black text-white">
              O
            </div>

            <div>
              <h3 className="text-sm font-black">
                Orange Money
              </h3>

              <p className="mt-1 text-[10px] text-[#999999]">
                Payment details displayed to sellers.
              </p>
            </div>
          </div>
        </div>

        <div className="grid gap-5 p-5 sm:p-6 md:grid-cols-2">
          <div>
            <label className="mb-2 block text-[10px] font-black uppercase tracking-wider text-[#777777]">
              Account Name
            </label>

            <input
              type="text"
              value={settings.orange_money_name}
              onChange={(event) =>
                updateSetting(
                  "orange_money_name",
                  event.target.value
                )
              }
              placeholder="Orange Money"
              className="h-12 w-full rounded-xl border border-black/10 bg-[#f7f7f5] px-4 text-sm font-bold outline-none focus:border-[#ff7900]"
            />
          </div>

          <div>
            <label className="mb-2 block text-[10px] font-black uppercase tracking-wider text-[#777777]">
              Payment Code / Number
            </label>

            <input
              type="text"
              value={settings.orange_money_code}
              onChange={(event) =>
                updateSetting(
                  "orange_money_code",
                  event.target.value
                )
              }
              placeholder="Enter Orange Money code"
              className="h-12 w-full rounded-xl border border-black/10 bg-[#f7f7f5] px-4 text-sm font-bold outline-none focus:border-[#ff7900]"
            />
          </div>
        </div>

        <div className="mx-5 mb-5 rounded-xl border border-black/5 bg-[#fafaf9] p-4 sm:mx-6 sm:mb-6">
          <p className="text-[9px] font-bold uppercase tracking-wider text-[#999999]">
            Seller Preview
          </p>

          <p className="mt-2 text-xs font-black">
            {settings.orange_money_name ||
              "Orange Money"}
          </p>

          <p className="mt-1 text-lg font-black">
            {settings.orange_money_code ||
              "Payment code not configured"}
          </p>
        </div>
      </section>

      {/* AFRIMONEY */}
      <section className="overflow-hidden rounded-2xl border border-black/5 bg-white shadow-sm">
        <div className="border-b border-black/5 p-5 sm:p-6">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#16734a] text-sm font-black text-white">
              A
            </div>

            <div>
              <h3 className="text-sm font-black">
                Afrimoney
              </h3>

              <p className="mt-1 text-[10px] text-[#999999]">
                Payment details displayed to sellers.
              </p>
            </div>
          </div>
        </div>

        <div className="grid gap-5 p-5 sm:p-6 md:grid-cols-2">
          <div>
            <label className="mb-2 block text-[10px] font-black uppercase tracking-wider text-[#777777]">
              Account Name
            </label>

            <input
              type="text"
              value={settings.afrimoney_name}
              onChange={(event) =>
                updateSetting(
                  "afrimoney_name",
                  event.target.value
                )
              }
              placeholder="Afrimoney"
              className="h-12 w-full rounded-xl border border-black/10 bg-[#f7f7f5] px-4 text-sm font-bold outline-none focus:border-[#16734a]"
            />
          </div>

          <div>
            <label className="mb-2 block text-[10px] font-black uppercase tracking-wider text-[#777777]">
              Payment Code / Number
            </label>

            <input
              type="text"
              value={settings.afrimoney_code}
              onChange={(event) =>
                updateSetting(
                  "afrimoney_code",
                  event.target.value
                )
              }
              placeholder="Enter Afrimoney code"
              className="h-12 w-full rounded-xl border border-black/10 bg-[#f7f7f5] px-4 text-sm font-bold outline-none focus:border-[#16734a]"
            />
          </div>
        </div>

        <div className="mx-5 mb-5 rounded-xl border border-black/5 bg-[#fafaf9] p-4 sm:mx-6 sm:mb-6">
          <p className="text-[9px] font-bold uppercase tracking-wider text-[#999999]">
            Seller Preview
          </p>

          <p className="mt-2 text-xs font-black">
            {settings.afrimoney_name ||
              "Afrimoney"}
          </p>

          <p className="mt-1 text-lg font-black">
            {settings.afrimoney_code ||
              "Payment code not configured"}
          </p>
        </div>
      </section>

      {/* MESSAGES */}
      {message && (
        <div className="rounded-xl border border-[#d8eee2] bg-[#f4fbf7] px-4 py-3">
          <p className="text-xs font-black text-[#16734a]">
            ✓ {message}
          </p>
        </div>
      )}

      {error && (
        <div className="rounded-xl border border-[#ffd9d0] bg-[#fff7f4] px-4 py-3">
          <p className="text-xs font-black text-[#d94318]">
            × {error}
          </p>
        </div>
      )}

      {/* SAVE BAR */}
      <div className="sticky bottom-4 z-20">
        <div className="flex flex-col gap-4 rounded-2xl border border-black/10 bg-white/95 p-4 shadow-xl backdrop-blur sm:flex-row sm:items-center sm:justify-between sm:p-5">
          <div>
            <p className="text-xs font-black">
              Activation Configuration
            </p>

            <p className="mt-1 text-[9px] text-[#999999]">
              Changes will be saved to Supabase.
            </p>
          </div>

          <button
            type="button"
            onClick={saveSettings}
            disabled={saving}
            className="rounded-xl bg-[#111111] px-7 py-3 text-xs font-black text-white transition hover:bg-[#ff5a2a] disabled:cursor-not-allowed disabled:opacity-50"
          >
            {saving ? "Saving..." : "Save Changes"}
          </button>
        </div>
      </div>
    </div>
  );
}