"use client";

import {
  ChangeEvent,
  useEffect,
  useState,
} from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase";

type PaymentMethod =
  | "orangemoney"
  | "afrimoney";

type PageStatus =
  | "loading"
  | "blocked"
  | "choose_method"
  | "payment"
  | "pending"
  | "approved"
  | "rejected";

type ActivationSettings = {
  id: string;
  activation_fee: number;
  currency: string;
  orange_money_code: string;
  orange_money_name: string;
  afrimoney_code: string;
  afrimoney_name: string;
  is_active: boolean;
};

type VerificationRecord = {
  id: string;
  seller_id: string;
  status: string;
};

type ActivationPayment = {
  id: string;
  seller_id: string;
  amount: number;
  currency: string;
  status: string;
  payment_method: string | null;
  receipt_url: string | null;
  payment_reference: string | null;
  rejection_reason: string | null;
  paid_at: string | null;
  created_at: string;
};

export default function SellerActivationPage() {
  const router = useRouter();
  const supabase = createClient();

  const [pageStatus, setPageStatus] =
    useState<PageStatus>("loading");

  const [settings, setSettings] =
    useState<ActivationSettings | null>(null);

  const [verification, setVerification] =
    useState<VerificationRecord | null>(null);

  const [payment, setPayment] =
    useState<ActivationPayment | null>(null);

  const [selectedMethod, setSelectedMethod] =
    useState<PaymentMethod | null>(null);

  const [receiptFile, setReceiptFile] =
    useState<File | null>(null);

  const [receiptName, setReceiptName] =
    useState("");

  const [loading, setLoading] =
    useState(false);

  const [error, setError] =
    useState("");

  const [success, setSuccess] =
    useState("");

  useEffect(() => {
    initializePage();
  }, []);

  /*
   * ========================================================
   * INITIALIZE PAGE
   * ========================================================
   */

  async function initializePage() {
    try {
      setPageStatus("loading");
      setError("");
      setSuccess("");

      /*
       * 1. CHECK AUTH
       */
      const {
        data: { user },
        error: authError,
      } =
        await supabase.auth.getUser();

      if (authError) {
        throw authError;
      }

      if (!user) {
        router.replace("/login");
        return;
      }

      /*
       * 2. CHECK VERIFICATION
       */
      const {
        data: verificationData,
        error: verificationError,
      } =
        await supabase
          .from("seller_verifications")
          .select(
            `
              id,
              seller_id,
              status
            `
          )
          .eq(
            "seller_id",
            user.id
          )
          .order(
            "created_at",
            {
              ascending: false,
            }
          )
          .limit(1)
          .maybeSingle();

      if (verificationError) {
        throw verificationError;
      }

      if (!verificationData) {
        setPageStatus("blocked");
        setError(
          "Your seller verification record could not be found."
        );
        return;
      }

      setVerification(
        verificationData as VerificationRecord
      );

      const verificationStatus =
        String(
          verificationData.status || ""
        )
          .toLowerCase()
          .trim();

      if (
        verificationStatus !==
          "approved" &&
        verificationStatus !==
          "verified"
      ) {
        setPageStatus("blocked");

        if (
          verificationStatus ===
            "submitted" ||
          verificationStatus ===
            "under_review"
        ) {
          setError(
            "Your identity verification is still under review."
          );
        } else if (
          verificationStatus ===
          "rejected"
        ) {
          setError(
            "Your identity verification was rejected. Please return to verification and submit a new document."
          );
        } else {
          setError(
            "Your identity verification must be approved before activation."
          );
        }

        return;
      }

      /*
       * 3. LOAD REAL ACTIVATION SETTINGS
       */
      const {
        data: settingsData,
        error: settingsError,
      } =
        await supabase
          .from(
            "seller_activation_settings"
          )
          .select(
            `
              id,
              activation_fee,
              currency,
              orange_money_code,
              orange_money_name,
              afrimoney_code,
              afrimoney_name,
              is_active
            `
          )
          .eq(
            "is_active",
            true
          )
          .order(
            "created_at",
            {
              ascending: false,
            }
          )
          .limit(1)
          .maybeSingle();

      if (settingsError) {
        throw settingsError;
      }

      if (!settingsData) {
        setPageStatus("blocked");
        setError(
          "Seller activation is currently unavailable."
        );
        return;
      }

      const normalizedSettings: ActivationSettings =
        {
          id: settingsData.id,
          activation_fee:
            Number(
              settingsData.activation_fee ??
                0
            ),
          currency:
            settingsData.currency ||
            "SLE",
          orange_money_code:
            settingsData.orange_money_code ||
            "",
          orange_money_name:
            settingsData.orange_money_name ||
            "Orange Money",
          afrimoney_code:
            settingsData.afrimoney_code ||
            "",
          afrimoney_name:
            settingsData.afrimoney_name ||
            "Afrimoney",
          is_active:
            Boolean(
              settingsData.is_active
            ),
        };

      setSettings(
        normalizedSettings
      );

      /*
       * 4. CHECK EXISTING ACTIVATION PAYMENT
       */
      await loadExistingPayment(
        user.id,
        normalizedSettings
      );
    } catch (err) {
      console.error(
        "Activation initialization error:",
        err
      );

      setPageStatus("blocked");

      setError(
        err instanceof Error
          ? err.message
          : "Unable to load seller activation."
      );
    }
  }

  /*
   * ========================================================
   * LOAD EXISTING PAYMENT
   * ========================================================
   */

  async function loadExistingPayment(
    sellerId: string,
    currentSettings: ActivationSettings
  ) {
    const {
      data: paymentData,
      error: paymentError,
    } = await supabase
      .from(
        "seller_activation_payments"
      )
      .select(
        `
          id,
          seller_id,
          amount,
          currency,
          status,
          payment_method,
          receipt_url,
          payment_reference,
          rejection_reason,
          paid_at,
          created_at
        `
      )
      .eq(
        "seller_id",
        sellerId
      )
      .order(
        "created_at",
        {
          ascending: false,
        }
      )
      .limit(1)
      .maybeSingle();

    if (paymentError) {
      /*
       * If the table is protected or empty, we don't
       * want the activation page itself to crash.
       */
      console.error(
        "Activation payment lookup error:",
        paymentError
      );

      setPayment(null);
      setPageStatus(
        "choose_method"
      );

      return;
    }

    if (!paymentData) {
      setPayment(null);
      setPageStatus(
        "choose_method"
      );
      return;
    }

    const currentPayment =
      paymentData as ActivationPayment;

    setPayment(currentPayment);

    const normalizedStatus =
      String(
        currentPayment.status || ""
      )
        .toLowerCase()
        .trim();

    /*
     * APPROVED
     */
    if (
      normalizedStatus ===
        "approved" ||
      normalizedStatus ===
        "completed" ||
      normalizedStatus ===
        "paid"
    ) {
      setPageStatus(
        "approved"
      );

      return;
    }

    /*
     * PENDING
     */
    if (
      normalizedStatus ===
        "pending" ||
      normalizedStatus ===
        "submitted" ||
      normalizedStatus ===
        "under_review"
    ) {
      setPageStatus(
        "pending"
      );

      return;
    }

    /*
     * REJECTED
     */
    if (
      normalizedStatus ===
        "rejected" ||
      normalizedStatus ===
        "failed"
    ) {
      setPageStatus(
        "rejected"
      );

      if (
        currentPayment.rejection_reason
      ) {
        setError(
          currentPayment.rejection_reason
        );
      }

      return;
    }

    /*
     * Otherwise allow another submission.
     */
    setPageStatus(
      "choose_method"
    );

    void currentSettings;
  }

  /*
   * ========================================================
   * SELECT PAYMENT METHOD
   * ========================================================
   */

  function choosePaymentMethod(
    method: PaymentMethod
  ) {
    setSelectedMethod(
      method
    );

    setReceiptFile(null);
    setReceiptName("");

    setError("");
    setSuccess("");

    setPageStatus(
      "payment"
    );

    const input =
      document.getElementById(
        "receipt-upload"
      ) as HTMLInputElement | null;

    if (input) {
      input.value = "";
    }
  }

  /*
   * ========================================================
   * RECEIPT SELECT
   * ========================================================
   */

  function handleReceiptChange(
    event: ChangeEvent<HTMLInputElement>
  ) {
    setError("");
    setSuccess("");

    const selectedFile =
      event.target.files?.[0] ||
      null;

    if (!selectedFile) {
      setReceiptFile(null);
      setReceiptName("");
      return;
    }

    const allowedTypes = [
      "image/jpeg",
      "image/png",
      "image/webp",
    ];

    if (
      !allowedTypes.includes(
        selectedFile.type
      )
    ) {
      setError(
        "Please upload a JPG, PNG, or WEBP screenshot of your payment receipt."
      );

      event.target.value = "";
      setReceiptFile(null);
      setReceiptName("");

      return;
    }

    const maxSize =
      10 * 1024 * 1024;

    if (
      selectedFile.size >
      maxSize
    ) {
      setError(
        "The receipt screenshot must be 10MB or smaller."
      );

      event.target.value = "";
      setReceiptFile(null);
      setReceiptName("");

      return;
    }

    setReceiptFile(
      selectedFile
    );

    setReceiptName(
      selectedFile.name
    );
  }

  /*
   * ========================================================
   * SUBMIT PAYMENT RECEIPT
   * ========================================================
   */

  async function submitReceipt() {
    if (loading) {
      return;
    }

    if (!selectedMethod) {
      setError(
        "Please choose a payment method first."
      );
      return;
    }

    if (!receiptFile) {
      setError(
        "Please upload your payment receipt screenshot."
      );
      return;
    }

    if (!settings) {
      setError(
        "Activation settings are unavailable."
      );
      return;
    }

    setLoading(true);
    setError("");
    setSuccess("");

    try {
      /*
       * Get logged-in seller.
       */
      const {
        data: { user },
        error: authError,
      } =
        await supabase.auth.getUser();

      if (authError) {
        throw authError;
      }

      if (!user) {
        router.replace("/login");
        return;
      }

      /*
       * Generate unique receipt path.
       */
      const extension =
        getFileExtension(
          receiptFile
        );

      const receiptPath =
        `${user.id}/receipts/${crypto.randomUUID()}.${extension}`;

      /*
       * Upload screenshot.
       *
       * We use the same private seller-verification
       * bucket only if that is the bucket already used
       * for seller uploads.
       *
       * For payment receipts, use the dedicated
       * seller-payment-receipts bucket.
       */
      const {
        error: uploadError,
      } =
        await supabase.storage
          .from(
            "seller-payment-receipts"
          )
          .upload(
            receiptPath,
            receiptFile,
            {
              upsert: false,
              contentType:
                receiptFile.type,
            }
          );

      if (uploadError) {
        throw new Error(
          `Receipt upload failed: ${uploadError.message}`
        );
      }

      /*
       * Create payment record.
       *
       * Amount and currency come from the real settings.
       */
      const reference =
        `MK-${Date.now()
          .toString(36)
          .toUpperCase()}-${crypto
          .randomUUID()
          .slice(0, 6)
          .toUpperCase()}`;

      const paymentMethod =
        selectedMethod ===
        "orangemoney"
          ? "Orange Money"
          : "Afrimoney";

      /*
       * If there is already a rejected payment,
       * create a fresh submission.
       *
       * If there is an existing pending payment,
       * don't create another one.
       */
      const existingStatus =
        String(
          payment?.status || ""
        )
          .toLowerCase()
          .trim();

      if (
        existingStatus ===
          "pending" ||
        existingStatus ===
          "submitted" ||
        existingStatus ===
          "under_review"
      ) {
        await supabase.storage
          .from(
            "seller-payment-receipts"
          )
          .remove([
            receiptPath,
          ]);

        throw new Error(
          "You already have a payment submission waiting for admin review."
        );
      }

      const {
        data: newPayment,
        error: paymentInsertError,
      } =
        await supabase
          .from(
            "seller_activation_payments"
          )
          .insert({
            seller_id:
              user.id,

            amount:
              settings.activation_fee,

            currency:
              settings.currency,

            status:
              "pending",

            payment_method:
              paymentMethod,

            receipt_url:
              receiptPath,

            payment_reference:
              reference,
          })
          .select(
            `
              id,
              seller_id,
              amount,
              currency,
              status,
              payment_method,
              receipt_url,
              payment_reference,
              rejection_reason,
              paid_at,
              created_at
            `
          )
          .single();

      if (
        paymentInsertError
      ) {
        await supabase.storage
          .from(
            "seller-payment-receipts"
          )
          .remove([
            receiptPath,
          ]);

        throw new Error(
          `Payment submission failed: ${paymentInsertError.message}`
        );
      }

      setPayment(
        newPayment as ActivationPayment
      );

      setReceiptFile(null);
      setReceiptName("");

      const input =
        document.getElementById(
          "receipt-upload"
        ) as HTMLInputElement | null;

      if (input) {
        input.value = "";
      }

      setPageStatus(
        "pending"
      );

      setSuccess(
        "Payment receipt submitted successfully. Your payment is now waiting for admin verification."
      );
    } catch (err) {
      console.error(
        "Receipt submission error:",
        err
      );

      setError(
        err instanceof Error
          ? err.message
          : "Unable to submit your payment receipt."
      );
    } finally {
      setLoading(false);
    }
  }

  /*
   * ========================================================
   * CHANGE METHOD AFTER REJECTION
   * ========================================================
   */

  function resubmitPayment() {
    setSelectedMethod(null);
    setReceiptFile(null);
    setReceiptName("");

    setError("");
    setSuccess("");

    setPageStatus(
      "choose_method"
    );

    setPayment(null);

    const input =
      document.getElementById(
        "receipt-upload"
      ) as HTMLInputElement | null;

    if (input) {
      input.value = "";
    }
  }

  /*
   * ========================================================
   * CHECK STATUS
   * ========================================================
   */

  async function refreshStatus() {
    if (loading) {
      return;
    }

    setLoading(true);
    setError("");

    try {
      await initializePage();
    } finally {
      setLoading(false);
    }
  }

  /*
   * ========================================================
   * FORMAT MONEY
   * ========================================================
   */

  function formatMoney() {
    if (!settings) {
      return "";
    }

    return `${settings.currency} ${Number(
      settings.activation_fee || 0
    ).toLocaleString(
      "en-SL",
      {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      }
    )}`;
  }

  /*
   * ========================================================
   * PAYMENT DETAILS
   * ========================================================
   */

  function getSelectedPaymentDetails() {
    if (
      !settings ||
      !selectedMethod
    ) {
      return {
        name: "",
        code: "",
      };
    }

    if (
      selectedMethod ===
      "orangemoney"
    ) {
      return {
        name:
          settings.orange_money_name ||
          "Orange Money",
        code:
          settings.orange_money_code ||
          "",
      };
    }

    return {
      name:
        settings.afrimoney_name ||
        "Afrimoney",
      code:
        settings.afrimoney_code ||
        "",
    };
  }

  /*
   * ========================================================
   * LOADING
   * ========================================================
   */

  if (
    pageStatus ===
    "loading"
  ) {
    return (
      <LoadingScreen />
    );
  }

  /*
   * ========================================================
   * BLOCKED
   * ========================================================
   */

  if (
    pageStatus ===
    "blocked"
  ) {
    return (
      <main className="min-h-screen bg-[#f7f7f5] px-5 py-10 text-[#111111] sm:px-8">

        <div className="mx-auto flex min-h-[80vh] max-w-xl items-center justify-center">

          <div className="w-full overflow-hidden rounded-[30px] border border-black/5 bg-white shadow-xl">

            <div className="bg-[#111111] px-7 py-8 text-center sm:px-10">

              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#ff5a2a] text-xl font-black text-white">
                M
              </div>

              <p className="mt-5 text-[9px] font-black uppercase tracking-[0.2em] text-[#ff5a2a]">
                MARKIT SELLER
              </p>

              <h1 className="mt-2 text-3xl font-black tracking-[-0.04em] text-white">
                Activation
              </h1>

            </div>

            <div className="p-7 sm:p-10">

              <div className="rounded-2xl border border-[#ffd9d0] bg-[#fff7f4] p-5">

                <div className="flex items-start gap-4">

                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#ff5a2a] text-sm font-black text-white">
                    !
                  </div>

                  <div>

                    <p className="text-sm font-black">
                      Verification required
                    </p>

                    <p className="mt-1 text-xs leading-5 text-[#777777]">
                      {error}
                    </p>

                  </div>

                </div>

              </div>

              <button
                type="button"
                onClick={() =>
                  router.push(
                    "/seller/verification"
                  )
                }
                className="mt-6 w-full rounded-xl bg-[#111111] py-4 text-xs font-black text-white transition hover:bg-[#ff5a2a]"
              >
                Go to Verification →
              </button>

            </div>

          </div>
        </div>

      </main>
    );
  }

  /*
   * ========================================================
   * APPROVED
   * ========================================================
   */

  if (
    pageStatus ===
    "approved"
  ) {
    return (
      <main className="min-h-screen bg-[#f7f7f5] px-5 py-10 text-[#111111]">

        <div className="mx-auto flex min-h-[80vh] max-w-xl items-center justify-center">

          <div className="w-full rounded-[30px] border border-black/5 bg-white p-8 text-center shadow-xl sm:p-10">

            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-[#eaf8f1] text-3xl font-black text-[#16734a]">
              ✓
            </div>

            <p className="mt-6 text-[9px] font-black uppercase tracking-[0.2em] text-[#16734a]">
              ACTIVATION COMPLETE
            </p>

            <h1 className="mt-2 text-3xl font-black tracking-[-0.04em] sm:text-4xl">
              You're ready to sell.
            </h1>

            <p className="mx-auto mt-4 max-w-md text-sm leading-6 text-[#777777]">
              Your activation payment has been approved.
              Your MARKIT Seller Center is now available.
            </p>

            <div className="mt-7 rounded-2xl bg-[#f7f7f5] p-5">

              <StatusRow
                label="Identity Verification"
                value="Approved"
                complete
              />

              <div className="my-3 h-px bg-black/5" />

              <StatusRow
                label="Activation Payment"
                value="Approved"
                complete
              />

              <div className="my-3 h-px bg-black/5" />

              <StatusRow
                label="Seller Center"
                value="Ready"
                complete
              />

            </div>

            <button
              type="button"
              onClick={() =>
                router.push(
                  "/seller"
                )
              }
              className="mt-7 w-full rounded-xl bg-[#ff5a2a] py-4 text-sm font-black text-white transition hover:bg-[#ef4d20]"
            >
              Enter Seller Center →
            </button>

          </div>

        </div>

      </main>
    );
  }

  /*
   * ========================================================
   * PAYMENT PENDING
   * ========================================================
   */

  if (
    pageStatus ===
    "pending"
  ) {
    return (
      <main className="min-h-screen bg-[#f7f7f5] px-5 py-8 text-[#111111] sm:px-8 sm:py-12">

        <div className="mx-auto w-full max-w-2xl">

          <Header />

          <div className="mt-8 rounded-[30px] border border-[#f1dfb5] bg-white p-7 text-center shadow-xl sm:p-10">

            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-[#fff7df] text-2xl font-black text-[#a16207]">
              ◷
            </div>

            <p className="mt-6 text-[9px] font-black uppercase tracking-[0.18em] text-[#a16207]">
              PAYMENT SUBMITTED
            </p>

            <h1 className="mt-2 text-3xl font-black tracking-[-0.04em]">
              Payment under review
            </h1>

            <p className="mx-auto mt-3 max-w-md text-sm leading-6 text-[#777777]">
              Your receipt has been submitted successfully.
              An administrator will review your payment before
              your seller account is activated.
            </p>

            {payment && (
              <div className="mx-auto mt-7 max-w-md rounded-2xl bg-[#f7f7f5] p-5 text-left">

                <InfoRow
                  label="Amount"
                  value={`${payment.currency} ${Number(
                    payment.amount
                  ).toLocaleString()}`}
                />

                <InfoRow
                  label="Payment Method"
                  value={
                    payment.payment_method ||
                    "Not specified"
                  }
                />

                {payment.payment_reference && (
                  <InfoRow
                    label="Reference"
                    value={
                      payment.payment_reference
                    }
                  />
                )}

                <InfoRow
                  label="Status"
                  value="Pending Review"
                  accent
                />

              </div>
            )}

            {success && (
              <div className="mt-6 rounded-xl border border-[#d8eee2] bg-[#f4fbf7] p-4">
                <p className="text-xs font-black text-[#16734a]">
                  ✓ {success}
                </p>
              </div>
            )}

            <button
              type="button"
              onClick={
                refreshStatus
              }
              disabled={loading}
              className="mt-7 w-full rounded-xl bg-[#111111] py-4 text-xs font-black text-white transition hover:bg-[#ff5a2a] disabled:opacity-50"
            >
              {loading
                ? "Checking..."
                : "Check Payment Status"}
            </button>

            <p className="mt-4 text-[9px] leading-5 text-[#999999]">
              You don't need to submit another receipt while
              this payment is under review.
            </p>

          </div>

        </div>

      </main>
    );
  }

  /*
   * ========================================================
   * REJECTED
   * ========================================================
   */

  if (
    pageStatus ===
    "rejected"
  ) {
    return (
      <main className="min-h-screen bg-[#f7f7f5] px-5 py-8 text-[#111111] sm:px-8 sm:py-12">

        <div className="mx-auto w-full max-w-2xl">

          <Header />

          <div className="mt-8 rounded-[30px] border border-[#ffd9d0] bg-white p-7 shadow-xl sm:p-10">

            <div className="text-center">

              <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-[#fff0eb] text-3xl font-black text-[#d94318]">
                ×
              </div>

              <p className="mt-6 text-[9px] font-black uppercase tracking-[0.18em] text-[#d94318]">
                PAYMENT NOT APPROVED
              </p>

              <h1 className="mt-2 text-3xl font-black tracking-[-0.04em]">
                Payment rejected
              </h1>

              <p className="mx-auto mt-3 max-w-md text-sm leading-6 text-[#777777]">
                Your payment submission was not approved by
                the administrator.
              </p>

            </div>

            {payment?.rejection_reason && (
              <div className="mt-7 rounded-2xl border border-[#ffd9d0] bg-[#fff7f4] p-5">

                <p className="text-[9px] font-black uppercase tracking-wider text-[#999999]">
                  Rejection Reason
                </p>

                <p className="mt-2 text-xs font-bold leading-5 text-[#8f321a]">
                  {
                    payment.rejection_reason
                  }
                </p>

              </div>
            )}

            <button
              type="button"
              onClick={
                resubmitPayment
              }
              className="mt-7 w-full rounded-xl bg-[#111111] py-4 text-xs font-black text-white transition hover:bg-[#ff5a2a]"
            >
              Submit Payment Again →
            </button>

          </div>

        </div>

      </main>
    );
  }

  /*
   * ========================================================
   * PAYMENT DETAILS
   * ========================================================
   */

  const paymentDetails =
    getSelectedPaymentDetails();

  /*
   * ========================================================
   * PAYMENT SCREEN
   * ========================================================
   */

  if (
    pageStatus ===
    "payment"
  ) {
    return (
      <main className="min-h-screen bg-[#f7f7f5] text-[#111111]">

        <Header />

        <section className="px-5 py-8 sm:px-8 sm:py-12">

          <div className="mx-auto max-w-3xl">

            {/* TITLE */}

            <div className="text-center">

              <p className="text-[9px] font-black uppercase tracking-[0.2em] text-[#ff5a2a]">
                STEP 2 OF 3
              </p>

              <h1 className="mt-3 text-3xl font-black tracking-[-0.05em] sm:text-4xl">
                Make your payment
              </h1>

              <p className="mx-auto mt-3 max-w-xl text-sm leading-6 text-[#777777]">
                Send exactly the amount below to the
                MARKIT payment number, then upload your
                payment receipt.
              </p>

            </div>

            {/* PROGRESS */}

            <div className="mx-auto mt-7 flex max-w-2xl items-center rounded-2xl border border-black/5 bg-white p-4 shadow-sm">

              <Step
                number="1"
                label="Choose Method"
                state="complete"
              />

              <div className="h-px flex-1 bg-[#16734a]/30" />

              <Step
                number="2"
                label="Pay & Upload"
                state="current"
              />

              <div className="h-px flex-1 bg-black/10" />

              <Step
                number="3"
                label="Admin Review"
                state="upcoming"
              />

            </div>

            {/* PAYMENT DETAILS CARD */}

            <div className="mt-7 overflow-hidden rounded-[30px] border border-black/5 bg-white shadow-xl">

              <div className="bg-[#111111] p-7 text-white sm:p-9">

                <div className="flex items-center justify-between gap-4">

                  <div>

                    <p className="text-[9px] font-black uppercase tracking-[0.18em] text-[#ff5a2a]">
                      PAY USING
                    </p>

                    <h2 className="mt-2 text-2xl font-black">
                      {paymentDetails.name}
                    </h2>

                  </div>

                  <div className="rounded-full bg-white/10 px-3 py-1.5 text-[8px] font-black text-white/70">
                    MANUAL PAYMENT
                  </div>

                </div>

              </div>

              <div className="p-7 sm:p-9">

                {/* AMOUNT */}

                <div className="rounded-2xl bg-[#f7f7f5] p-6 text-center">

                  <p className="text-[9px] font-black uppercase tracking-[0.18em] text-[#999999]">
                    AMOUNT TO PAY
                  </p>

                  <p className="mt-2 text-4xl font-black tracking-[-0.04em] sm:text-5xl">
                    {formatMoney()}
                  </p>

                </div>

                {/* PAYMENT NUMBER */}

                <div className="mt-5 rounded-2xl border-2 border-[#ff5a2a] bg-[#fff8f5] p-6 text-center">

                  <p className="text-[9px] font-black uppercase tracking-[0.18em] text-[#ff5a2a]">
                    SEND PAYMENT TO
                  </p>

                  <p className="mt-3 break-all text-3xl font-black tracking-wide">
                    {paymentDetails.code}
                  </p>

                  <p className="mt-2 text-[10px] text-[#888888]">
                    Registered MARKIT payment account
                  </p>

                </div>

                {/* INSTRUCTIONS */}

                <div className="mt-6 rounded-2xl bg-[#f7f7f5] p-5">

                  <p className="text-xs font-black">
                    How to complete your activation
                  </p>

                  <div className="mt-4 space-y-4">

                    <Instruction
                      number="1"
                      text={`Open ${paymentDetails.name} and send ${formatMoney()} to ${paymentDetails.code}.`}
                    />

                    <Instruction
                      number="2"
                      text="Complete the payment and keep the transaction receipt."
                    />

                    <Instruction
                      number="3"
                      text="Take a clear screenshot of the payment receipt."
                    />

                    <Instruction
                      number="4"
                      text="Upload the screenshot below and submit it for admin verification."
                    />

                  </div>

                </div>

                {/* RECEIPT */}

                <div className="mt-7">

                  <p className="text-xs font-black">
                    Upload payment receipt
                  </p>

                  <p className="mt-1 text-[10px] leading-5 text-[#999999]">
                    Upload a screenshot showing the successful
                    transaction.
                  </p>

                  <label
                    htmlFor="receipt-upload"
                    className={`mt-4 block cursor-pointer rounded-2xl border-2 border-dashed p-7 text-center transition ${
                      receiptFile
                        ? "border-[#16734a] bg-[#f4fbf7]"
                        : "border-black/10 bg-[#fafaf9] hover:border-[#ff5a2a] hover:bg-[#fff8f5]"
                    }`}
                  >

                    <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#111111] text-xl font-black text-white">
                      ↑
                    </div>

                    <p className="mt-4 text-sm font-black">
                      {receiptFile
                        ? "Receipt selected"
                        : "Upload receipt screenshot"}
                    </p>

                    <p className="mt-2 text-[10px] leading-5 text-[#999999]">
                      JPG, PNG or WEBP
                      <br />
                      Maximum 10MB
                    </p>

                    {receiptName && (
                      <div className="mx-auto mt-4 max-w-md rounded-xl bg-white px-4 py-3 shadow-sm">

                        <p className="truncate text-xs font-black">
                          {receiptName}
                        </p>

                      </div>
                    )}

                    <input
                      id="receipt-upload"
                      type="file"
                      accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
                      onChange={
                        handleReceiptChange
                      }
                      className="hidden"
                      disabled={
                        loading
                      }
                    />

                  </label>

                </div>

                {/* ERROR */}

                {error && (
                  <div className="mt-5 rounded-xl border border-[#ffd9d0] bg-[#fff7f4] p-4">

                    <p className="break-words text-xs font-black leading-5 text-[#d94318]">
                      × {error}
                    </p>

                  </div>
                )}

                {/* SUBMIT */}

                <button
                  type="button"
                  onClick={
                    submitReceipt
                  }
                  disabled={
                    loading ||
                    !receiptFile
                  }
                  className="mt-6 w-full rounded-xl bg-[#ff5a2a] py-4 text-sm font-black text-white transition hover:bg-[#ef4d20] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {loading
                    ? "Submitting Receipt..."
                    : "Submit Payment for Verification"}
                </button>

                {/* CHANGE METHOD */}

                <button
                  type="button"
                  onClick={() => {
                    setSelectedMethod(
                      null
                    );
                    setReceiptFile(
                      null
                    );
                    setReceiptName(
                      ""
                    );
                    setError("");
                    setSuccess("");
                    setPageStatus(
                      "choose_method"
                    );
                  }}
                  disabled={loading}
                  className="mt-3 w-full py-3 text-[10px] font-black text-[#777777] hover:text-[#111111] disabled:opacity-50"
                >
                  ← Change Payment Method
                </button>

              </div>

            </div>

          </div>

        </section>

      </main>
    );
  }

  /*
   * ========================================================
   * CHOOSE PAYMENT METHOD
   * ========================================================
   */

  return (
    <main className="min-h-screen bg-[#f7f7f5] text-[#111111]">

      <Header />

      <section className="px-5 py-8 sm:px-8 sm:py-12">

        <div className="mx-auto max-w-3xl">

          {/* TITLE */}

          <div className="text-center">

            <p className="text-[9px] font-black uppercase tracking-[0.2em] text-[#ff5a2a]">
              STEP 1 OF 3
            </p>

            <h1 className="mt-3 text-4xl font-black tracking-[-0.05em] sm:text-5xl">
              Activate your seller account.
            </h1>

            <p className="mx-auto mt-4 max-w-xl text-sm leading-6 text-[#777777]">
              Your identity verification is approved.
              Choose your preferred payment method to
              continue your MARKIT seller activation.
            </p>

          </div>

          {/* PROGRESS */}

          <div className="mx-auto mt-8 flex max-w-2xl items-center rounded-2xl border border-black/5 bg-white p-4 shadow-sm">

            <Step
              number="1"
              label="Choose Method"
              state="current"
            />

            <div className="h-px flex-1 bg-black/10" />

            <Step
              number="2"
              label="Pay & Upload"
              state="upcoming"
            />

            <div className="h-px flex-1 bg-black/10" />

            <Step
              number="3"
              label="Admin Review"
              state="upcoming"
            />

          </div>

          {/* AMOUNT */}

          <div className="mx-auto mt-7 max-w-md rounded-2xl bg-[#111111] p-6 text-center text-white">

            <p className="text-[9px] font-black uppercase tracking-[0.18em] text-white/45">
              ONE-TIME ACTIVATION FEE
            </p>

            <p className="mt-2 text-4xl font-black tracking-[-0.04em]">
              {formatMoney()}
            </p>

            <p className="mt-2 text-[10px] text-white/45">
              No monthly activation payment
            </p>

          </div>

          {/* METHODS */}

          <div className="mt-8">

            <p className="text-center text-xs font-black">
              Choose your payment method
            </p>

            <div className="mt-4 grid gap-4 sm:grid-cols-2">

              <PaymentMethodChoice
                name={
                  settings?.orange_money_name ||
                  "Orange Money"
                }
                code={
                  settings?.orange_money_code ||
                  ""
                }
                onClick={() =>
                  choosePaymentMethod(
                    "orangemoney"
                  )
                }
              />

              <PaymentMethodChoice
                name={
                  settings?.afrimoney_name ||
                  "Afrimoney"
                }
                code={
                  settings?.afrimoney_code ||
                  ""
                }
                onClick={() =>
                  choosePaymentMethod(
                    "afrimoney"
                  )
                }
              />

            </div>

          </div>

          {/* NOTICE */}

          <div className="mt-7 rounded-2xl border border-black/5 bg-white p-5 shadow-sm">

            <div className="flex items-start gap-3">

              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#fff0eb] text-sm font-black text-[#ff5a2a]">
                !
              </div>

              <div>

                <p className="text-xs font-black">
                  Important
                </p>

                <p className="mt-1 text-[10px] leading-5 text-[#777777]">
                  After making the payment, you must upload
                  a screenshot of your payment receipt. Your
                  seller account will only be activated after
                  an administrator verifies the receipt.
                </p>

              </div>

            </div>

          </div>

        </div>

      </section>

    </main>
  );
}

/* ========================================================
 * HEADER
 * ======================================================== */

function Header() {
  return (
    <header className="border-b border-black/5 bg-white">

      <div className="mx-auto flex h-20 max-w-7xl items-center justify-between px-5 sm:px-8 lg:px-12">

        <div className="flex items-center gap-3">

          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#ff5a2a] text-lg font-black text-white">
            M
          </div>

          <div>

            <div className="text-xl font-black tracking-[-0.05em]">
              MARK
              <span className="text-[#ff5a2a]">
                IT
              </span>
            </div>

            <p className="text-[8px] font-black uppercase tracking-[0.18em] text-[#999999]">
              Seller Activation
            </p>

          </div>

        </div>

        <div className="hidden rounded-full bg-[#eaf8f1] px-3 py-1.5 text-[8px] font-black text-[#16734a] sm:block">
          VERIFICATION APPROVED
        </div>

      </div>

    </header>
  );
}

/* ========================================================
 * PAYMENT METHOD CHOICE
 * ======================================================== */

function PaymentMethodChoice({
  name,
  code,
  onClick,
}: {
  name: string;
  code: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="group rounded-[26px] border border-black/5 bg-white p-6 text-left shadow-sm transition hover:-translate-y-1 hover:border-[#ff5a2a]/30 hover:shadow-lg"
    >

      <div className="flex items-start justify-between">

        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#111111] text-sm font-black text-[#ff5a2a]">
          $
        </div>

        <span className="text-lg text-[#aaaaaa] transition group-hover:translate-x-1 group-hover:text-[#ff5a2a]">
          →
        </span>

      </div>

      <p className="mt-6 text-lg font-black">
        {name}
      </p>

      <p className="mt-1 text-[9px] font-bold uppercase tracking-wider text-[#999999]">
        Payment Method
      </p>

      <div className="mt-4 rounded-xl bg-[#f7f7f5] px-4 py-3">

        <p className="break-all text-sm font-black tracking-wide">
          {code || "Payment number unavailable"}
        </p>

      </div>

      <p className="mt-4 text-[10px] font-bold text-[#ff5a2a]">
        Choose {name} →
      </p>

    </button>
  );
}

/* ========================================================
 * STEP
 * ======================================================== */

function Step({
  number,
  label,
  state,
}: {
  number: string;
  label: string;
  state:
    | "complete"
    | "current"
    | "upcoming";
}) {
  return (
    <div className="flex min-w-0 shrink-0 items-center gap-2">

      <div
        className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[9px] font-black ${
          state === "complete"
            ? "bg-[#16734a] text-white"
            : state === "current"
            ? "bg-[#ff5a2a] text-white"
            : "bg-[#eeeeec] text-[#999999]"
        }`}
      >
        {state === "complete"
          ? "✓"
          : number}
      </div>

      <span
        className={`hidden text-[8px] font-black uppercase tracking-wider sm:block ${
          state === "upcoming"
            ? "text-[#aaaaaa]"
            : "text-[#111111]"
        }`}
      >
        {label}
      </span>

    </div>
  );
}

/* ========================================================
 * INSTRUCTION
 * ======================================================== */

function Instruction({
  number,
  text,
}: {
  number: string;
  text: string;
}) {
  return (
    <div className="flex items-start gap-3">

      <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#111111] text-[9px] font-black text-white">
        {number}
      </div>

      <p className="pt-1 text-[10px] leading-5 text-[#555555]">
        {text}
      </p>

    </div>
  );
}

/* ========================================================
 * INFO ROW
 * ======================================================== */

function InfoRow({
  label,
  value,
  accent = false,
}: {
  label: string;
  value: string;
  accent?: boolean;
}) {
  return (
    <div className="flex items-center justify-between gap-4 py-2">

      <span className="text-[10px] font-bold text-[#999999]">
        {label}
      </span>

      <span
        className={`max-w-[65%] break-words text-right text-xs font-black ${
          accent
            ? "text-[#a16207]"
            : "text-[#111111]"
        }`}
      >
        {value}
      </span>

    </div>
  );
}

/* ========================================================
 * STATUS ROW
 * ======================================================== */

function StatusRow({
  label,
  value,
  complete,
}: {
  label: string;
  value: string;
  complete: boolean;
}) {
  return (
    <div className="flex items-center justify-between gap-4">

      <div className="flex items-center gap-3">

        <span
          className={`h-2 w-2 rounded-full ${
            complete
              ? "bg-[#16734a]"
              : "bg-[#cccccc]"
          }`}
        />

        <span className="text-xs font-bold">
          {label}
        </span>

      </div>

      <span
        className={`text-[9px] font-black ${
          complete
            ? "text-[#16734a]"
            : "text-[#999999]"
        }`}
      >
        {value}
      </span>

    </div>
  );
}

/* ========================================================
 * LOADING SCREEN
 * ======================================================== */

function LoadingScreen() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-[#f7f7f5] px-5">

      <div className="text-center">

        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#111111] text-xl font-black text-[#ff5a2a]">
          M
        </div>

        <div className="mx-auto mt-6 h-8 w-8 animate-spin rounded-full border-4 border-black/10 border-t-[#ff5a2a]" />

        <p className="mt-5 text-sm font-black">
          Preparing activation...
        </p>

        <p className="mt-1 text-xs text-[#999999]">
          Loading your seller account.
        </p>

      </div>

    </main>
  );
}

/* ========================================================
 * FILE EXTENSION
 * ======================================================== */

function getFileExtension(
  file: File
) {
  const parts =
    file.name.split(".");

  if (parts.length <= 1) {
    return "file";
  }

  return (
    parts[
      parts.length - 1
    ]?.toLowerCase() ||
    "file"
  );
}