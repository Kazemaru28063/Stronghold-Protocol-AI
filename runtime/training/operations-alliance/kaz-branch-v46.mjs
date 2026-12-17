// Low K is the cover-to-Kaz route, even when Gravel happens to arrive early.
export function observeKazBranch(o,c,options){
 if(options.route==='kazimierz'&&options.tempoK>0&&options.tempoK<.5){
  options.kazMode='raid';options.kazBranchReason='fixed-cover-to-kaz';
 }
}
