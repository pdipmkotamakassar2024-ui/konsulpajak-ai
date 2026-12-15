"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { recordUserLogin } from "@/lib/chat/quota-server";
import { createAdminClient } from "@/utils/supabase/admin";
import { createClient } from "@/utils/supabase/server";

export async function login(formData: FormData) {
  const supabase = await createClient();

  const data = {
    email: formData.get("email") as string,
    password: formData.get("password") as string,
  };

  const { data: authData, error } = await supabase.auth.signInWithPassword(data);

  if (error) {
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

  const data = {
    email: formData.get("email") as string,
    password: formData.get("password") as string,
  };

  const { data: authData, error } = await supabase.auth.signUp({
    email: data.email,
    password: data.password,
    options: {
      data: {
        name: formData.get("name") as string,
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

  revalidatePath("/", "layout");
  redirect("/");
}

export async function logout() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  revalidatePath("/", "layout");
  redirect("/login");
}
