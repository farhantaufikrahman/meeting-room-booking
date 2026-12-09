import { PlanetImage } from "@/components/PlanetImage";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="auth">
      <PlanetImage name="Saturn" size={520} className="auth-planet -top-40 -right-48 opacity-90" />
      <PlanetImage name="Neptune" size={260} className="auth-planet -bottom-24 -left-20 opacity-80" />
      <PlanetImage name="Mars" size={70} className="auth-planet top-[18%] left-[12%] hidden md:block" />
      <div className="relative w-full max-w-[440px]">{children}</div>
    </div>
  );
}
