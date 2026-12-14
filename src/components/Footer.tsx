import { SocialLinks } from "@/components/SocialLinks";

export function Footer() {
  return (
    <footer className="border-t border-bark/10 bg-cream px-5 py-10 text-sm text-bark/70">
      <div className="mx-auto flex max-w-6xl flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <p className="font-serif text-xl text-bark">The Loony'Bin</p>
        <div className="flex items-center gap-4">
          <p>Lake Minnewawa · near McGregor, Minnesota</p>
          <SocialLinks />
        </div>
      </div>
    </footer>
  );
}
