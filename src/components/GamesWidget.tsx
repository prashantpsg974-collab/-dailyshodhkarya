"use client";

import React, { useState } from "react";
import { Gamepad2, RotateCcw, Sparkles, Trophy, X, CheckCircle2 } from "lucide-react";
import { AnimatePresence, motion } from "framer-motion";
import { toMarathiDigits } from "@/lib/epaper-data";

// Valid 9x9 Sudoku puzzle (0 = empty)
const INITIAL_BOARD: number[][] = [
  [5, 3, 0, 0, 7, 0, 0, 0, 0],
  [6, 0, 0, 1, 9, 5, 0, 0, 0],
  [0, 9, 8, 0, 0, 0, 0, 6, 0],
  [8, 0, 0, 0, 6, 0, 0, 0, 3],
  [4, 0, 0, 8, 0, 3, 0, 0, 1],
  [7, 0, 0, 0, 2, 0, 0, 0, 6],
  [0, 6, 0, 0, 0, 0, 2, 8, 0],
  [0, 0, 0, 4, 1, 9, 0, 0, 5],
  [0, 0, 0, 0, 8, 0, 0, 7, 9],
];

const SOLUTION_BOARD: number[][] = [
  [5, 3, 4, 6, 7, 8, 9, 1, 2],
  [6, 7, 2, 1, 9, 5, 3, 4, 8],
  [1, 9, 8, 3, 4, 2, 5, 6, 7],
  [8, 5, 9, 7, 6, 1, 4, 2, 3],
  [4, 2, 6, 8, 5, 3, 7, 9, 1],
  [7, 1, 3, 9, 2, 4, 8, 5, 6],
  [9, 6, 1, 5, 3, 7, 2, 8, 4],
  [2, 8, 7, 4, 1, 9, 6, 3, 5],
  [3, 4, 5, 2, 8, 6, 1, 7, 9],
];

interface GamesWidgetProps {
  modalOpen: boolean;
  onOpenModal: () => void;
  onCloseModal: () => void;
}

export function GamesWidget({ modalOpen, onOpenModal, onCloseModal }: GamesWidgetProps) {
  const [board, setBoard] = useState<number[][]>(() =>
    INITIAL_BOARD.map((row) => [...row])
  );
  const [selectedCell, setSelectedCell] = useState<[number, number] | null>(null);
  const [statusMessage, setStatusMessage] = useState<string>("");

  const handleCellInput = (num: number) => {
    if (!selectedCell) return;
    const [r, c] = selectedCell;
    if (INITIAL_BOARD[r][c] !== 0) return;

    setBoard((prev) => {
      const next = prev.map((row) => [...row]);
      next[r][c] = num;
      return next;
    });
    setStatusMessage("");
  };

  const handleReset = () => {
    setBoard(INITIAL_BOARD.map((row) => [...row]));
    setSelectedCell(null);
    setStatusMessage("");
  };

  const handleCheck = () => {
    let filled = 0;
    let errors = 0;
    for (let r = 0; r < 9; r++) {
      for (let c = 0; c < 9; c++) {
        if (board[r][c] !== 0) {
          filled++;
          if (board[r][c] !== SOLUTION_BOARD[r][c]) {
            errors++;
          }
        }
      }
    }

    if (errors === 0 && filled === 81) {
      setStatusMessage("अभिनंदन! तुम्ही आजचे संपूर्ण सुडोकू कोडे अचूक सोडवले आहे!");
    } else if (errors === 0) {
      setStatusMessage("आतापर्यंतचे सर्व अंक अचूक आहेत! पुढे सुरू ठेवा.");
    } else {
      setStatusMessage(`सध्या ${toMarathiDigits(errors)} रकान्यांमध्ये दुरुस्ती आवश्यक आहे.`);
    }
  };

  const handleHint = () => {
    const emptyCells: Array<[number, number]> = [];
    for (let r = 0; r < 9; r++) {
      for (let c = 0; c < 9; c++) {
        if (board[r][c] === 0) emptyCells.push([r, c]);
      }
    }
    if (emptyCells.length === 0) return;
    const [r, c] =
      selectedCell && board[selectedCell[0]][selectedCell[1]] === 0
        ? selectedCell
        : emptyCells[0];
    setBoard((prev) => {
      const next = prev.map((row) => [...row]);
      next[r][c] = SOLUTION_BOARD[r][c];
      return next;
    });
    setSelectedCell([r, c]);
    setStatusMessage("एक अचूक अंक भरला आहे!");
  };

  return (
    <>
      {/* Teaser Card on Home Page */}
      <section
        id="games"
        className="rounded-2xl border border-stone-200 bg-gradient-to-br from-amber-50/70 via-white to-stone-50 p-5 shadow-sm"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-100 text-amber-700">
              <Gamepad2 className="h-5 w-5" />
            </div>
            <div>
              <span className="inline-block rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                दैनिक ब्रेन बूस्टर
              </span>
              <h3 className="text-base font-extrabold text-stone-900">
                खेळ व उपक्रम • दैनिक सुडोकू
              </h3>
            </div>
          </div>
          <Trophy className="h-5 w-5 text-amber-600" />
        </div>

        {/* Mini 3x3 visual preview */}
        <div className="mt-4 flex items-center gap-4 rounded-xl border border-amber-200/80 bg-white p-3.5">
          <div className="grid grid-cols-3 gap-1 rounded-lg border-2 border-stone-800 bg-stone-100 p-1.5 shrink-0">
            {["५", "३", "", "६", "", "१", "", "९", "८"].map((val, idx) => (
              <div
                key={idx}
                className="flex h-7 w-7 items-center justify-center rounded-xs bg-white text-xs font-extrabold text-stone-800 shadow-2xs"
              >
                {val || "•"}
              </div>
            ))}
          </div>
          <div className="flex-1">
            <p className="text-xs font-bold text-stone-800">
              आजचे सुडोकू आव्हान क्र. १८१२
            </p>
            <p className="mt-1 text-xs leading-relaxed text-stone-600">
              विचारशक्तीला चालना देण्यासाठी दररोज नवीन मराठी सुडोकू कोडे सोडवा.
            </p>
            <button
              type="button"
              onClick={onOpenModal}
              className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-stone-900 px-3.5 py-1.5 text-xs font-bold text-white transition hover:bg-red-700 cursor-pointer"
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>आत्ता सुडोकू खेळा</span>
            </button>
          </div>
        </div>
      </section>

      {/* Interactive Sudoku Modal */}
      <AnimatePresence>
        {modalOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs"
          >
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="w-full max-w-md rounded-2xl bg-white p-5 shadow-2xl"
            >
              <div className="mb-4 flex items-center justify-between border-b border-stone-200 pb-3">
                <div>
                  <h3 className="text-lg font-extrabold text-stone-900">
                    दैनिक सुडोकू — दैनिक शोध कार्य
                  </h3>
                  <p className="text-xs text-stone-500">
                    रकाना निवडा आणि १ ते ९ अंक भरा
                  </p>
                </div>
                <button
                  type="button"
                  onClick={onCloseModal}
                  aria-label="बंद करा"
                  className="rounded-lg p-1.5 text-stone-500 hover:bg-stone-100 hover:text-stone-800 cursor-pointer"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              {/* 9x9 Grid */}
              <div className="mx-auto grid max-w-[342px] grid-cols-9 border-2 border-stone-900 bg-stone-900">
                {board.map((row, r) =>
                  row.map((val, c) => {
                    const isGiven = INITIAL_BOARD[r][c] !== 0;
                    const isSelected =
                      selectedCell?.[0] === r && selectedCell?.[1] === c;
                    const rightThick = c === 2 || c === 5;
                    const bottomThick = r === 2 || r === 5;

                    return (
                      <button
                        key={`${r}-${c}`}
                        type="button"
                        onClick={() => setSelectedCell([r, c])}
                        className={`flex h-9 w-full items-center justify-center border border-stone-200 text-sm font-bold transition cursor-pointer ${
                          rightThick ? "border-r-2 border-r-stone-900" : ""
                        } ${bottomThick ? "border-b-2 border-b-stone-900" : ""} ${
                          isSelected
                            ? "bg-red-100 text-red-900 ring-2 ring-inset ring-red-600"
                            : isGiven
                              ? "bg-stone-100 text-stone-900"
                              : "bg-white text-red-700 hover:bg-amber-50"
                        }`}
                      >
                        {val !== 0 ? toMarathiDigits(val) : ""}
                      </button>
                    );
                  })
                )}
              </div>

              {/* Number Pad */}
              <div className="mt-4 grid grid-cols-5 gap-2">
                {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => handleCellInput(n)}
                    className="rounded-lg border border-stone-200 bg-stone-50 py-2 text-sm font-extrabold text-stone-800 hover:border-red-400 hover:bg-red-50 hover:text-red-700 cursor-pointer"
                  >
                    {toMarathiDigits(n)}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => handleCellInput(0)}
                  className="rounded-lg border border-stone-200 bg-stone-100 py-2 text-xs font-bold text-stone-700 hover:bg-stone-200 cursor-pointer"
                >
                  पुसा
                </button>
              </div>

              {statusMessage && (
                <div className="mt-3 flex items-center gap-2 rounded-lg bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-900">
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-amber-700" />
                  <span>{statusMessage}</span>
                </div>
              )}

              {/* Actions */}
              <div className="mt-4 flex items-center justify-between gap-2 border-t border-stone-100 pt-3">
                <button
                  type="button"
                  onClick={handleReset}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-stone-200 px-3 py-2 text-xs font-semibold text-stone-700 hover:bg-stone-100 cursor-pointer"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>रीसेट</span>
                </button>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleHint}
                    className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-bold text-amber-800 hover:bg-amber-100 cursor-pointer"
                  >
                    मदत (Hint)
                  </button>
                  <button
                    type="button"
                    onClick={handleCheck}
                    className="rounded-lg bg-red-700 px-4 py-2 text-xs font-bold text-white hover:bg-red-800 cursor-pointer"
                  >
                    तपासा
                  </button>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
