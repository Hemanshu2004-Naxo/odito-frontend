import Image from "next/image";

// Below the fold at 375px (the hero fills the first screen). The source files
// are 512x512 PNGs (~230 KB each) shown at 24px, so next/image serves a
// 32/48px AVIF/WebP instead and lazy-loads it.
export default function TrustBar() {
  return (
    <section className="py-12 border-y border-outline-variant/10 bg-surface-container-low/30">
      <div className="max-w-7xl mx-auto px-8">
        <p className="text-center text-xs uppercase tracking-[0.3em] font-bold text-on-surface-variant/60 mb-10">
          Trusted by 10,000+ industry-leading teams
        </p>
        <div className="flex flex-wrap justify-center items-center gap-12 md:gap-24 opacity-50 grayscale hover:grayscale-0 transition-all duration-500">
          <Image
            alt="Nvidia logo"
            src="https://lh3.googleusercontent.com/aida-public/AB6AXuC5I0zUzuElwl0juD1ISu_tIpfS_MuCY6G9bfiYP4A_fo-zFgAmYyutJMQ_SH4ANrpvZER795A-O4McSPfPUdwayhfuG8fOjT2zwjz4ubukMPiZIU-Q8pS6vr7tL-tDJ6-9gXbgBqGihO9vZSwobjuC5QWSkEPpgg0byE9YyAOfLpbu4lSSGKQA5OKjlqIwjjateyswoYW4wXFGTT0y7lvg5mWmwXLvUsTiKWc2yWIPKl6-VQbid75KuKp5VZUsQytX0PrCmhwasqg"
            width={24}
            height={24}
            sizes="24px"
            loading="lazy"
            className="h-6 w-6 object-contain"
          />
          <Image
            alt="Loom logo"
            src="https://lh3.googleusercontent.com/aida-public/AB6AXuBTfXVzBnFVAvg6qT3mi4JBJ88fZgJyjX-rRv6PLrbaDt40gu4_8NKlHIIEtabNVrsiswWjIUkeyXrZ3bhIzhKEHo2NEg7SEcVPma0o2kBXKtCAi5qa5RwWXBOSeG6_MBWmBpRyL2vsCgkG9OAGbCcWzjwzmLlCmLF9ondELqon_2_E06QGg--J0l5EMQyy7yPM_XN7BeQbQOwxY4HqrhF_v9yaK02VG-D47z9bLFcS1HlokpIl-hhcAEBOh7Cw7nt46NBkdrR0GBw"
            width={24}
            height={24}
            sizes="24px"
            loading="lazy"
            className="h-6 w-6 object-contain"
          />
          <Image
            alt="Raycast logo"
            src="https://lh3.googleusercontent.com/aida-public/AB6AXuB09VOsYU5QIFZs5IcJFUrYfoUnDNW2hlcNDY64OPFSBx5WhZlKdvmIshvhZtPwuwXvAEtKY9hqsfzTRO-zwvoWM3IMLRy6RB_sD0RI5VyWcO4LCaMWow7Wcm6-mJsCEMccUlvA28CcuXlrdVeOVx0imozhuqu2KFByrYgvupe-Hm1KfMSg3XoxbB1rIOhY6eqmTOsbBDE9xULojX6DFaQM7Ewu_1U2IVY3EpVH4KwmHuaTBuCZUCe8vaKboFK0wFtNQBsNFkTpxpo"
            width={24}
            height={24}
            sizes="24px"
            loading="lazy"
            className="h-6 w-6 object-contain"
          />
          <Image
            alt="Slack logo"
            src="https://lh3.googleusercontent.com/aida-public/AB6AXuBOD0f5k5vSYkkoNxlN4yYDWRghnhMIZpY9ezYnHEUIGyRSU2ZnLeUFRzagruoSeBecv4nEQCxVIgFrTZUE2fDK_JmW1GQtZI_cb6MLOSuFQsQ1_7z8sYNhgG330TuIBtvHBNCX_kxEpvl4NR4VHIctWRFJSM9XrWUztq7ZDxou1hFWzm_612YbYtTXFcnZVaYKmJcpZltCKiyJ0GspCaA3oOXlGPUa5e0YahVCaoOF6wnYj24UZdE_hq9k2poayJIHIsiDk9GwHjQ"
            width={24}
            height={24}
            sizes="24px"
            loading="lazy"
            className="h-6 w-6 object-contain"
          />
        </div>
      </div>
    </section>
  );
}
