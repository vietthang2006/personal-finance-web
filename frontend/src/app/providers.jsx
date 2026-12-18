import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { AuthProvider } from "@/features/auth";
import { BalancePrivacyProvider } from "@/shared/context/BalancePrivacyContext";
import { ToastProvider } from "@/shared/context/ToastContext";
import { I18nProvider } from "@/shared/i18n/I18nProvider";
import { ThemeProvider } from "@/shared/theme/ThemeProvider";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});

export default function Providers({ children }) {
  return (
    <ThemeProvider>
      <BalancePrivacyProvider>
        <I18nProvider>
          <ToastProvider>
            <QueryClientProvider client={queryClient}>
              <AuthProvider>{children}</AuthProvider>
            </QueryClientProvider>
          </ToastProvider>
        </I18nProvider>
      </BalancePrivacyProvider>
    </ThemeProvider>
  );
}
