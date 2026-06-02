import { Navigate, Route, Routes } from 'react-router-dom';
import type { ReactNode } from 'react';
import { LandingPage } from '@/features/landing/landing-page';
import { LoginPage } from '@/features/auth/login-page';
import { DashboardPage } from '@/features/dashboard/dashboard-page';
import { OrdersPage } from '@/features/orders/orders-page';
import { KitchenPage } from '@/features/kitchen/kitchen-page';
import { DeliveryPage } from '@/features/delivery/delivery-page';
import { DispatchPage } from '@/features/delivery/dispatch-page';
import { MyDeliveriesPage } from '@/features/delivery/my-deliveries-page';
import { MenuPage } from '@/features/menu/menu-page';
import { CustomersPage } from '@/features/customers/customers-page';
import { ReportsPage } from '@/features/reports/reports-page';
import { ConfigPage } from '@/features/config/config-page';
import { ProtectedRoute } from '@/app/protected-route';
import { AppShell } from '@/app/shell';

function Protected({ children }: { children: ReactNode }) {
  return (
    <ProtectedRoute>
      <AppShell>{children}</AppShell>
    </ProtectedRoute>
  );
}

export default function App() {
  return (
    <Routes>
      {/* Public sales/landing page */}
      <Route path="/" element={<LandingPage />} />
      <Route path="/login" element={<LoginPage />} />
      <Route path="/inicio" element={<Protected><DashboardPage /></Protected>} />
      <Route path="/pedidos" element={<Protected><OrdersPage /></Protected>} />
      <Route path="/cocina" element={<Protected><KitchenPage /></Protected>} />
      <Route path="/delivery" element={<Protected><DeliveryPage /></Protected>} />
      <Route path="/repartos" element={<Protected><DispatchPage /></Protected>} />
      <Route path="/mis-entregas" element={<Protected><MyDeliveriesPage /></Protected>} />
      <Route path="/menu" element={<Protected><MenuPage /></Protected>} />
      <Route path="/clientes" element={<Protected><CustomersPage /></Protected>} />
      <Route path="/reportes" element={<Protected><ReportsPage /></Protected>} />
      <Route path="/config" element={<Protected><ConfigPage /></Protected>} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
