import { useState, useEffect, useCallback, useRef } from "react";
import { motion as Motion, AnimatePresence } from "framer-motion";
import { RefreshCw, X, Play } from "lucide-react";
import toast from "react-hot-toast";

const JUMP_STRENGTH = 120;
const GRAVITY = 5;
const PLAYER_SIZE = 40;
const GAME_WIDTH = 400;
const GAME_HEIGHT = 200;

const QueueRunner = ({ onGameEnd, onBadgeEarned }) => {
  const [gameState, setGameState] = useState("IDLE");
  const [score, setScore] = useState(0);
  const [playerY, setPlayerY] = useState(0);
  const [isJumping, setIsJumping] = useState(false);
  const [obstacles, setObstacles] = useState([]);
  const gameLoopRef = useRef(null);
  const playerYRef = useRef(0);

  useEffect(() => {
    playerYRef.current = playerY;
  }, [playerY]);

  const handleJump = useCallback(() => {
    if (!isJumping && gameState === "PLAYING") {
      setIsJumping(true);
      setPlayerY(JUMP_STRENGTH);
    }
  }, [isJumping, gameState]);

  const startGame = useCallback(() => {
    setScore(0);
    setObstacles([]);
    setPlayerY(0);
    setIsJumping(false);
    setGameState("PLAYING");
  }, []);

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.code === "Space" || e.code === "ArrowUp") {
        e.preventDefault();
        if (gameState === "IDLE" || gameState === "GAME_OVER") startGame();
        else handleJump();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [gameState, handleJump, startGame]);

  useEffect(() => {
    if (gameState !== "PLAYING") return;

    const gameLoop = () => {
      setPlayerY((y) => {
        if (y > 0 || isJumping) {
          const newY = y - GRAVITY;
          if (newY <= 0) {
            setIsJumping(false);
            return 0;
          }
          return newY;
        }
        return 0;
      });

      setObstacles((prev) => {
        const speed = 5 + Math.floor(score / 10);
        const next = prev.map((o) => ({ ...o, x: o.x - speed }));

        if (next.length === 0 || next[next.length - 1].x < GAME_WIDTH - 150) {
          if (Math.random() < 0.02) {
            next.push({
              id: Date.now() + Math.random(),
              x: GAME_WIDTH,
              width: 20,
              height: 30 + Math.random() * 20,
              scored: false,
            });
          }
        }

        const currentY = playerYRef.current;
        const playerBox = {
          x: 50,
          y: GAME_HEIGHT - PLAYER_SIZE - currentY,
          w: PLAYER_SIZE,
          h: PLAYER_SIZE,
        };
        for (const o of next) {
          if (
            playerBox.x < o.x + o.width &&
            playerBox.x + playerBox.w > o.x &&
            playerBox.y < GAME_HEIGHT &&
            playerBox.y + playerBox.h > GAME_HEIGHT - o.height
          ) {
            setGameState("GAME_OVER");
          }
        }

        const passed = next.filter((o) => o.x < 50 && !o.scored);
        if (passed.length > 0) {
          setScore((s) => s + 1);
          passed.forEach((o) => {
            o.scored = true;
          });
        }

        return next.filter((o) => o.x > -50);
      });

      gameLoopRef.current = requestAnimationFrame(gameLoop);
    };

    gameLoopRef.current = requestAnimationFrame(gameLoop);
    return () => cancelAnimationFrame(gameLoopRef.current);
  }, [gameState, isJumping, score]);

  useEffect(() => {
    if (gameState === "GAME_OVER" && score >= 50) {
      onBadgeEarned("Patient Pro");
      toast.success("Patient Pro badge earned!");
    }
  }, [gameState, score, onBadgeEarned]);

  return (
    <div
      className="relative w-full max-w-[420px] mx-auto overflow-hidden bg-[#02324D] rounded-2xl border border-[var(--border-color)] touch-none shadow-[var(--shadow-lg)]"
      onClick={gameState === "PLAYING" ? handleJump : undefined}
    >
      <div className="absolute top-3.5 left-4 z-10 flex items-center gap-2">
        <div className="bg-black/35 px-3 py-1 rounded-full border border-white/15 text-xs font-bold text-white">
          Score: <span className="text-[#F36621]">{score}</span>
        </div>
      </div>

      <div className="absolute top-3.5 right-4 z-10">
        <button
          type="button"
          onClick={onGameEnd}
          aria-label="Close Queue Runner"
          className="p-1.5 bg-black/35 rounded-full text-white/75 hover:text-white border border-white/15 cursor-pointer"
        >
          <X size={15} />
        </button>
      </div>

      <div className="relative h-[200px] w-full pt-[40px]">
        <Motion.div
          animate={{ y: -playerY }}
          transition={{ type: "spring", damping: 20, stiffness: 300 }}
          className="absolute left-[50px] bottom-0 text-3xl select-none"
          style={{ width: PLAYER_SIZE, height: PLAYER_SIZE }}
        >
          🏃
        </Motion.div>

        {obstacles.map((o) => (
          <div
            key={o.id}
            className="absolute bottom-0 bg-[#F36621] rounded-t-md"
            style={{ left: o.x, width: o.width, height: o.height }}
          />
        ))}

        <div className="absolute bottom-0 w-full h-1 bg-white/20" />
      </div>

      <AnimatePresence>
        {gameState !== "PLAYING" && (
          <Motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="absolute inset-0 bg-[#02324D]/92 backdrop-blur-xs z-20 flex flex-col items-center justify-center p-6 text-center text-white"
          >
            {gameState === "IDLE" ? (
              <>
                <div className="w-12 h-12 bg-[#F36621]/20 text-[#F36621] rounded-xl flex items-center justify-center mb-4">
                  <Play size={22} />
                </div>
                <h3 className="font-display text-lg font-bold">Queue Runner</h3>
                <p className="text-xs text-white/75 mt-1 mb-5">
                  Press Space or tap to jump while waiting for your turn.
                </p>
                <button
                  type="button"
                  onClick={startGame}
                  className="btn-primary w-full"
                >
                  Start Game
                </button>
              </>
            ) : (
              <>
                <h3 className="font-display text-xl font-bold">Game Over</h3>
                <p className="text-sm font-semibold text-[#F36621] mt-1 mb-4">
                  Final Score: {score}
                </p>
                {score < 50 && (
                  <p className="text-xs text-white/65 mb-4">
                    Score 50+ to earn the Patient Pro badge.
                  </p>
                )}
                <button
                  type="button"
                  onClick={startGame}
                  className="btn-primary w-full"
                >
                  <RefreshCw size={15} /> Play Again
                </button>
              </>
            )}
          </Motion.div>
        )}
      </AnimatePresence>

      <div className="p-2.5 bg-black/25 text-[10px] text-center font-semibold uppercase tracking-widest text-white/60">
        Space / Tap to Jump
      </div>
    </div>
  );
};

export default QueueRunner;
