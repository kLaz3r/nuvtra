"use client";

import { Loader2, LogIn } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { IconButton } from "~/components/ui/icon-button";
import { Input } from "~/components/ui/input";
import { signIn } from "~/lib/auth-client";
import { handleToEmail } from "~/lib/user";

const SignInPage = () => {
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setIsLoading(true);
    try {
      const { error: signInError } = await signIn.email({
        email: handleToEmail(username),
        password,
      });
      if (signInError) {
        setError(signInError.message ?? "Handle sau parolă incorectă.");
        return;
      }
      router.push("/feed");
      router.refresh();
    } catch {
      setError("A apărut o eroare. Încearcă din nou.");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="relative flex min-h-screen flex-col items-center justify-center gap-8 overflow-clip px-12 text-text">
      <div className="absolute right-0 -z-10 h-[512px] w-[512px] translate-x-48 translate-y-64 cursor-none overflow-hidden opacity-20 md:h-[1024px] md:w-[1024px]">
        <NuvtraSVG />
      </div>
      <h1 className="text-center text-5xl font-bold md:text-6xl">
        Bine ai venit pe <span className="font-black text-primary">NUVTRA</span>
        !
      </h1>
      <div>
        <p className="max-w-2xl text-center text-lg md:text-xl">
          Conectează-te cu oameni care împărtășesc aceleași interese, explorează
          idei noi și inspiră-te din comunitatea noastră globală.
        </p>
        <br />
        <p className="max-w-2xl text-center text-lg md:text-xl">
          Intră în contul tău sau creează unul nou pentru a începe.
        </p>
      </div>
      <form
        onSubmit={(e) => void handleSubmit(e)}
        className="flex w-full max-w-sm flex-col gap-4"
      >
        <label htmlFor="signin-handle" className="sr-only">
          Handle
        </label>
        <Input
          id="signin-handle"
          type="text"
          placeholder="Handle"
          required
          autoComplete="username"
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          className="border border-primary bg-background"
        />
        <label htmlFor="signin-password" className="sr-only">
          Parolă
        </label>
        <Input
          id="signin-password"
          type="password"
          placeholder="Parolă"
          required
          autoComplete="current-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className="border border-primary bg-background"
        />
        {error && (
          <p role="alert" className="text-sm text-error">
            {error}
          </p>
        )}
        <IconButton
          type="submit"
          label={isLoading ? "Se încarcă..." : "Logare"}
          variant="primary"
          size="lg"
          wrapperClassName="self-center"
          disabled={isLoading}
        >
          {isLoading ? <Loader2 className="animate-spin" /> : <LogIn />}
        </IconButton>
      </form>
      <p className="text-lg">
        Nu ai cont?{" "}
        <Link href="/sign-up" className="font-semibold text-primary hover:underline">
          Creează unul nou
        </Link>
      </p>
      <Link
        href="/feed"
        className="rounded-md border border-primary/50 px-4 py-2 text-sm font-semibold text-primary transition-colors hover:bg-primary/10"
      >
        Continuă ca vizitator
      </Link>
      <p className="max-w-sm text-center text-xs text-text-muted">
        În modul vizitator poți doar să vezi postările și profilurile publice.
        Postarea, like-urile, comentariile și mesajele necesită autentificare.
      </p>
    </div>
  );
};

export default SignInPage;

const NuvtraSVG = () => {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 41 40" fill="none">
      <path
        d="M25.945 17.348C25.6747 17.043 23.7246 15.0515 21.6115 12.9224C16.5711 7.84392 12.4841 3.58998 11.8052 2.71545C11.5472 2.38306 12.0094 2.07644 13.825 1.37555C17.6656 -0.107021 21.3612 -0.384519 25.3398 0.510924L26.5971 0.793896L26.6091 4.02965C26.6535 15.9409 26.6442 17.9049 26.5436 17.9037C26.4847 17.9029 26.2154 17.6529 25.945 17.348Z"
        fill="#99CCDE"
      />
      <path
        d="M31.7435 23.5108L28.8722 20.6473L28.8241 11.1243C28.7976 5.88665 28.8131 1.60132 28.8585 1.60132C29.0382 1.60132 31.1615 3.03651 32.5578 4.10174C33.3695 4.72094 34.178 5.29615 34.3545 5.37999L34.6755 5.53243V15.9534C34.6755 21.6849 34.6619 26.3744 34.6451 26.3744C34.6284 26.3744 33.3227 25.0858 31.7435 23.5108Z"
        fill="#99CCDE"
      />
      <path
        d="M4.37764 30.9431C0.686394 25.5516 -0.151207 18.7103 2.1808 13C2.57493 12.0349 4.51525 8.69471 4.68181 8.69458C4.84065 8.69445 4.93063 27.4542 4.78472 30.1491L4.71504 31.4359L4.37764 30.9431Z"
        fill="#99CCDE"
      />
      <path
        d="M36.8924 20.0487C36.8632 8.97772 36.8694 8.54571 37.0529 8.79664C37.1579 8.94016 37.4426 9.32129 37.6856 9.64358C41.5 14.7032 41.9404 22.6132 38.7684 29.0906C38.3957 29.8515 37.1367 31.5625 36.9498 31.5618C36.9349 31.5618 36.9091 26.3809 36.8924 20.0487Z"
        fill="#99CCDE"
      />
      <path
        d="M30.6846 34.6587C29.1008 33.0947 27.0916 31.0433 25.3652 29.2277C24.9527 28.7939 23.3143 27.105 21.7244 25.4746C18.799 22.4749 17.5905 21.201 13.4355 16.7365C12.1702 15.377 10.196 13.328 9.04844 12.1832L6.96191 10.1018L6.99265 7.82371L7.02338 5.54562L7.79516 4.8891C8.21964 4.52801 8.7114 4.04772 8.88795 3.8218C9.28088 3.31899 9.31214 3.31594 9.67015 3.7453C9.82794 3.93454 10.2647 4.37521 10.6408 4.72457C11.0168 5.07394 11.6382 5.71709 12.0217 6.15379C12.8401 7.08589 18.2653 12.7218 21.1935 15.6819C23.293 17.8043 24.9929 19.6087 26.3796 21.187C26.8145 21.6819 28.4072 23.3494 29.919 24.8924C31.4308 26.4354 32.9269 27.9865 33.2436 28.3392C33.5602 28.6919 34.024 29.1619 34.2741 29.3837L34.7289 29.7869V32.1867V34.5866L34.3811 34.7882C33.8709 35.0841 32.7166 36.0141 32.6516 36.1816C32.5447 36.4572 32.3645 36.3177 30.6846 34.6587Z"
        fill="#99CCDE"
      />
      <path
        d="M12.1598 37.8553C11.112 37.2988 9.55095 36.2799 8.4053 35.405C7.96322 35.0673 7.49016 34.7193 7.35405 34.6317L7.10657 34.4723L7.11444 24.1166C7.12297 12.9153 7.13244 12.6857 7.55258 13.4625C7.6167 13.581 8.18573 14.2164 8.81712 14.8745C9.90417 16.0075 12.3603 18.7622 12.8809 19.4324L13.1215 19.7421L13.1089 29.0399C13.102 34.1536 13.0884 38.3368 13.0787 38.3359C13.069 38.3351 12.6555 38.1187 12.1598 37.8553Z"
        fill="#99CCDE"
      />
      <path
        d="M18.8394 39.8755C17.7325 39.7254 15.6645 39.2995 15.5559 39.1993C15.4369 39.0895 15.3305 28.488 15.4156 25.222L15.494 22.2168L15.7731 22.5753C15.9266 22.7725 17.5489 24.4584 19.3781 26.3216C23.0685 30.0808 24.7399 31.8228 26.8414 34.1005C28.5612 35.9644 29.4199 36.828 29.9123 37.189C30.5075 37.6253 30.4058 37.6981 27.8694 38.652C24.8338 39.7936 21.5333 40.2408 18.8394 39.8755Z"
        fill="#99CCDE"
      />
    </svg>
  );
};
