import { useNavigate } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { Button } from '../components/ui/Button';

export default function NotFoundPage() {
  const navigate = useNavigate();
  return (
    <div className="min-h-[60vh] flex flex-col items-center justify-center text-center px-6 br-enter">
      <div className="br-label-eyebrow">Error 404</div>
      <h1 className="br-editorial-heading text-5xl br-text-primary mt-2">Page not found</h1>
      <p className="text-sm br-text-muted mt-2 max-w-sm leading-relaxed">
        The route you opened does not exist inside BriefReady.
      </p>
      <Button className="mt-6" icon={ArrowLeft} onClick={() => navigate('/dashboard')}>
        Return to Command Centre
      </Button>
    </div>
  );
}
