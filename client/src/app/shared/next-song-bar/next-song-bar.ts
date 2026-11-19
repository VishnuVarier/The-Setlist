// FILE: client/src/app/shared/next-song-bar/next-song-bar.ts
// PURPOSE: The Previous / Next bar under the song page when it is opened from a setlist.
import { Component, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import { SetlistStep } from '../setlist-order';

@Component({
  selector: 'app-next-song-bar',
  imports: [RouterLink],
  templateUrl: './next-song-bar.html',
  styleUrl: './next-song-bar.css',
})
export class NextSongBarComponent {
  // Where the current song is in the setlist, with the songs before and after it.
  step = input.required<SetlistStep>();
  // The setlist the song was opened from (for "Back to setlist").
  setlistId = input.required<string>();
  // Fired when Previous or Next is clicked; the song page does the navigation.
  move = output<'previous' | 'next'>();

  // Tell the song page to open the previous or next song (only when there is one).
  go(direction: 'previous' | 'next') {
    if (this.step()[direction]) {
      this.move.emit(direction);
    }
  }
}
