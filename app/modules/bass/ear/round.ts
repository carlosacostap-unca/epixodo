import { same, type Question } from "./music";

export const outcomes = {solo:"Sin ayuda",helped:"Con ayuda",wrong:"Errores",skipped:"Omitidas"};
export type Result = {question:Question; outcome:keyof typeof outcomes; received?:number[]};
export type Round = {
  questions:Question[]; results:Result[]; hints:number; previous?:number[];
  phase:"ready"|"answer"|"review"|"summary";
};
export function prepare(questions:Question[]):Round {
  return {questions,results:[],hints:0,phase:"ready"};
}
export type Action = {type:"heard"|"hint"|"next"|"reveal"} | {type:"submit";answer:number[]};
export function advance(state:Round,action:Action):Round {
  const {phase,questions,results,hints,previous} = state;
  if (phase==="summary") return state;
  if (phase==="review") {
    if (action.type!=="next") return state;
    return {questions,results,hints:0,phase:results.length===questions.length ? "summary" : "ready"};
  }
  if (action.type==="heard") return {...state,phase:"answer"};
  if (phase!=="answer") return state;
  const question = questions[results.length];
  if (action.type==="hint") return {...state,hints:Math.min(hints+1,question.hints.length)};
  if (action.type!=="submit" && action.type!=="reveal") return state;
  const received = action.type==="submit" ? action.answer : previous;
  const correct = received && same(question.answer,received);
  if (!correct && received && !previous) return {...state,previous:received};
  const outcome = correct ? (previous || hints ? "helped" : "solo") : received ? "wrong" : "skipped";
  return {...state,phase:"review",results:[...results,{question,received,outcome}]};
}
