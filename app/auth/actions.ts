"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { recordUserLogin } from "@/lib/chat/quota-server";
import { createAdminClient } from "@/utils/supabase/admin";
import { createClient } from "@/utils/supabase/server";

export async function login(formData: FormData) {
  const supabase = await createClient();

  const email = ((formData.get("email") as string) || "").trim();
  const password = (formData.get("password") as string) || "";

  if (!email || !password) {
    return { error: "Email dan kata sandi wajib diisi." };
  }

  const { data: authData, error } = await supabase.auth.signInWithPassword({
    email,
    password,
  });

  if (error) {
    if (error.message.toLowerCase().includes("invalid login credentials")) {
      return { error: "Email atau kata sandi salah." };
    }
    if (error.message.toLowerCase().includes("email not confirmed")) {
      return { error: "Email belum dikonfirmasi. Silakan cek inbox email Anda." };
    }
    return { error: error.message };
  }

  if (authData?.user) {
    try {
      await recordUserLogin(createAdminClient(), authData.user, "password");
    } catch (err) {
      console.warn("password_login_tracking_failed", err);
    }
  }

  revalidatePath("/", "layout");
  redirect("/");
}

export async function signup(formData: FormData) {
  const supabase = await createClient();

  const name = ((formData.get("name") as string) || "").trim();
  const email = ((formData.get("email") as string) || "").trim();
  const password = (formData.get("password") as string) || "";

  if (!email || !password) {
    return { error: "Email dan kata sandi wajib diisi." };
  }
  if (password.length < 6) {
    return { error: "Kata sandi minimal 6 karakter." };
  }

  const { data: authData, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      data: {
        name: name || undefined,
      },
    },
  });

  if (error) {
    return { error: error.message };
  }

  if (authData?.user) {
    try {
      await recordUserLogin(createAdminClient(), authData.user, "signup");
    } catch (err) {
      console.warn("signup_tracking_failed", err);
    }
  }

  if (!authData?.session) {
    return {
      success:
        "Pendaftaran berhasil! Silakan cek inbox email Anda untuk konfirmasi sebelum masuk.",
    };
  }

  revalidatePath("/", "layout");
  redirect("/");
}

export async function logout() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  revalidatePath("/", "layout");
  redirect("/login");
}
