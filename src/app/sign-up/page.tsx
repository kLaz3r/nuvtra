"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "~/components/ui/button";
import { Input } from "~/components/ui/input";
import { Textarea } from "~/components/ui/textarea";
import { signUp } from "~/lib/auth-client";
import { cn } from "~/lib/utils";

const SignUpPage = () => {
  const router = useRouter();
  const [formData, setFormData] = useState({
    username: "",
    email: "",
    password: "",
    location: "Romania",
    bio: "",
  });
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setIsLoading(true);
    try {
      const { error: signUpError } = await signUp.email({
        email: formData.email,
        password: formData.password,
        name: formData.username,
        username: formData.username,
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
        className="mt-6 flex w-full flex-col items-center justify-center gap-4"
      >
        <div className="flex flex-col items-start justify-start gap-2">
          <h1 className="text-2xl font-semibold">Nume de utilizator</h1>
          <StyledInput
            placeholder="username"
            className="w-full"
            value={formData.username}
            onChange={handleChange("username")}
            required
          />
        </div>

        <div className="flex flex-col items-start justify-start gap-2">
          <h1 className="text-2xl font-semibold">Email</h1>
          <StyledInput
            type="email"
            placeholder="Email"
            className="w-full"
            value={formData.email}
            onChange={handleChange("email")}
            required
          />
        </div>

        <div className="flex flex-col items-start justify-start gap-2">
          <h1 className="text-2xl font-semibold">Parolă</h1>
          <StyledInput
            type="password"
            placeholder="Minim 8 caractere"
            className="w-full"
            value={formData.password}
            onChange={handleChange("password")}
            required
          />
        </div>

        <div className="flex flex-col items-start justify-start gap-2">
          <h1 className="text-2xl font-semibold">Locatie</h1>
          <StyledInput
            placeholder="Locatie"
            className="w-full"
            value={formData.location}
            onChange={handleChange("location")}
          />
        </div>

        <div className="flex w-full max-w-96 flex-col items-start justify-start gap-2">
          <h1 className="text-2xl font-semibold">Bio</h1>
          <div className="relative w-full">
            <div className="absolute inset-0 rounded-md bg-gradient-to-r from-primary to-secondary"></div>
            <Textarea
              className="relative m-[1px] min-h-32 w-[calc(100%-2px)] bg-background"
              value={formData.bio}
              onChange={handleChange("bio")}
            />
          </div>
        </div>

        {error && <p className="text-sm text-error">{error}</p>}

        <div className="mt-2 flex w-full max-w-96 items-center justify-end">
          <Button
            type="submit"
            disabled={isLoading}
            className="bg-primary px-8 py-6 text-xl font-bold text-background hover:bg-primary/80"
          >
            {isLoading ? "Se creează..." : "Salveaza"}
          </Button>
        </div>
      </form>
      <p className="text-lg">
        Ai deja cont?{" "}
        <Link href="/sign-in" className="font-semibold text-primary hover:underline">
          Logare
        </Link>
      </p>
    </div>
  );
};

const StyledInput = ({
  placeholder,
  className,
  value,
  onChange,
  type = "text",
  required = false,
}: {
  placeholder: string;
  className: string;
  value?: string;
  onChange?: (e: React.ChangeEvent<HTMLInputElement>) => void;
  type?: string;
  required?: boolean;
}) => {
  return (
    <div className={cn("relative w-full md:w-96", className)}>
      <div className="absolute inset-0 rounded-md bg-gradient-to-r from-primary to-secondary"></div>
      <Input
        type={type}
        required={required}
        placeholder={placeholder}
        className="relative m-[1px] w-[calc(100%-2px)] bg-background"
        value={value}
        onChange={onChange}
      />
    </div>
  );
};

export default SignUpPage;
