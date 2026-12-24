import { MotionConfig } from 'framer-motion';
import { AppProvider } from './context/AppContext';
import { AppRoutes } from './routes/AppRoutes';

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <AppProvider>
        <AppRoutes />
      </AppProvider>
    </MotionConfig>
  );
}
