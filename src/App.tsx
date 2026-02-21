import { useState } from 'react';
import IntroAnimation from './components/IntroAnimation';
import GameShowcase from './components/GameShowcase';

function App() {
  const [introComplete, setIntroComplete] = useState(false);

  return (
    <>
      {!introComplete && <IntroAnimation onComplete={() => setIntroComplete(true)} />}
      {introComplete && <GameShowcase />}
    </>
  );
}

export default App;
