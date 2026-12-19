"use client";

import { Loader2, UserPlus } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { CountrySelect } from "~/components/CountrySelect";
import { IconButton } from "~/components/ui/icon-button";
import { Input } from "~/components/ui/input";
import { Textarea } from "~/components/ui/textarea";
import { signUp } from "~/lib/auth-client";
import { handleToEmail } from "~/lib/user";

const SignUpPage = () => {
  const router = useRouter();
  const [formData, setFormData] = useState({
    username: "",
    name: "",
    password: "",
    location: "RO",
    bio: "",
  });
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setIsLoading(true);
    try {
      const handle = formData.username.trim().toLowerCase();
      const { error: signUpError } = await signUp.email({
        email: handleToEmail(handle),
        password: formData.password,
        name: formData.name.trim() || handle,
        username: handle,
        location: formData.location,
        bio: formData.bio,
      });
      if (signUpError) {
        setError(signUpError.message ?? "Nu s-a putut crea contul.");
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

  const handleChange =
    (field: keyof typeof formData) =>
    (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
      setFormData((prev) => ({
        ...prev,
        [field]: e.target.value,
      }));
    };

  return (
    <div className="flex flex-col items-center justify-start gap-2 px-4 pt-12 md:gap-4">
      <div className="text-2xl font-semibold">Creează-ți contul NUVTRA.</div>
      <form
        onSubmit={(e) => void handleSubmit(e)}
        className="mt-6 flex w-full max-w-2xl flex-col items-center justify-center gap-4"
      >
        <div className="flex w-full flex-col items-start justify-start gap-2">
          <label htmlFor="signup-handle" className="text-2xl font-semibold">
            Handle
          </label>
          <StyledInput
            id="signup-handle"
            placeholder="handle"
            className="w-full"
            value={formData.username}
            onChange={handleChange("username")}
            required
            pattern="[A-Za-z0-9_.]{3,50}"
            title="3-50 caractere: litere, cifre, underscore sau punct"
            ariaDescribedBy="signup-handle-help"
          />
          <p id="signup-handle-help" className="text-sm text-text-muted">
            Unic și permanent. Te vei conecta cu acest handle. Litere, cifre,
            underscore sau punct.
          </p>
        </div>

        <div className="flex w-full flex-col items-start justify-start gap-2">
          <label htmlFor="signup-name" className="text-2xl font-semibold">
            Nume afișat
          </label>
          <StyledInput
            id="signup-name"
            placeholder="Numele tău"
            className="w-full"
            value={formData.name}
            onChange={handleChange("name")}
            required
          />
        </div>

        <div className="flex w-full flex-col items-start justify-start gap-2">
          <label htmlFor="signup-password" className="text-2xl font-semibold">
            Parolă
          </label>
          <StyledInput
            id="signup-password"
            type="password"
            minLength={8}
            placeholder="Minim 8 caractere"
            className="w-full"
            value={formData.password}
            onChange={handleChange("password")}
            required
          />
        </div>

        <div className="flex w-full flex-col items-start justify-start gap-2">
          <label htmlFor="signup-country" className="text-2xl font-semibold">
            Țară
          </label>
          <CountrySelect
            id="signup-country"
            value={formData.location}
            onChange={(location) =>
              setFormData((prev) => ({ ...prev, location }))
            }
            className="w-full"
          />
        </div>

        <div className="flex w-full flex-col items-start justify-start gap-2">
          <label htmlFor="signup-bio" className="text-2xl font-semibold">
            Bio
          </label>
          <Textarea
            id="signup-bio"
            maxLength={500}
            className="min-h-32 w-full border border-solid border-primary/40 bg-background"
            value={formData.bio}
            onChange={handleChange("bio")}
          />
        </div>

        {error && (
          <p role="alert" className="text-sm text-error">
            {error}
          </p>
        )}

        <div className="mt-2 flex w-full items-center justify-end">
          <IconButton
            type="submit"
            label={isLoading ? "Se creează..." : "Salveaza"}
            variant="primary"
            size="lg"
            disabled={isLoading}
          >
            {isLoading ? <Loader2 className="animate-spin" /> : <UserPlus />}
          </IconButton>
        </div>
      </form>
      <p className="text-lg">
        Ai deja cont?{" "}
        <Link href="/sign-in" className="font-semibold text-primary hover:underline">
          Logare
        </Link>
      </p>
      <Link
        href="/feed"
        className="rounded-md border border-primary/50 px-4 py-2 text-sm font-semibold text-primary transition-colors hover:bg-primary/10"
      >
        Continuă ca vizitator
      </Link>
    </div>
  );
};

const StyledInput = ({
  id,
  placeholder,
  className,
  value,
  onChange,
  type = "text",
  required = false,
  pattern,
  title,
  minLength,
  ariaDescribedBy,
}: {
  id?: string;
  placeholder: string;
  className: string;
  value?: string;
  onChange?: (e: React.ChangeEvent<HTMLInputElement>) => void;
  type?: string;
  required?: boolean;
  pattern?: string;
  title?: string;
  minLength?: number;
  ariaDescribedBy?: string;
}) => {
  return (
    <Input
      id={id}
      type={type}
      required={required}
      placeholder={placeholder}
      pattern={pattern}
      title={title}
      minLength={minLength}
      aria-describedby={ariaDescribedBy}
      className={`border border-primary/40 bg-background ${className}`}
      value={value}
      onChange={onChange}
    />
  );
};

export default SignUpPage;
