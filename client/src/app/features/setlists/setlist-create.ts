// FILE: client/src/app/features/setlists/setlist-create.ts
// PURPOSE: Page for creating a new setlist in a band.
import { sortPerformers } from '@setlist/shared/sort';
import { Component, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { ApiService, Band } from '../../core/api';
import { DateInputComponent } from '../../shared/date-input/date-input';

@Component({
  selector: 'app-setlist-create',
  imports: [FormsModule, RouterLink, DateInputComponent],
  templateUrl: './setlist-create.html',
  styleUrl: './setlist-create.css',
})
export class SetlistCreateComponent implements OnInit {
  bandId = '';
  name = '';
  venue = '';
  date = '';
  dateValid = true;
  bandMembers = signal<NonNullable<Band['members']>>([]);
  // Ids of the members playing this setlist; everyone is ticked to start with.
  chosenMembers: string[] = [];
  saving = signal(false);
  message = signal('');

  constructor(
    private readonly route: ActivatedRoute,
    private readonly router: Router,
    private readonly api: ApiService,
  ) {}

  // Read the band id from the URL and show the band in the header.
  ngOnInit() {
    this.bandId = this.route.snapshot.paramMap.get('bandId') ?? '';
    this.api.band(this.bandId).subscribe({
      next: (band) => {
        // Members are listed by name (a sorted copy).
        this.bandMembers.set(
          sortPerformers(band.members || [], (member) => ({
            name: this.memberName(member),
            id: this.memberId(member),
          })),
        );
        this.chosenMembers = (band.members || []).map((member) => this.memberId(member));
      },
      error: (error) => this.message.set(error.error?.message || 'Could not load the band.'),
    });
  }

  // Tick or untick a band member for this setlist.
  toggleMember(userId: string) {
    if (this.chosenMembers.includes(userId)) {
      this.chosenMembers = this.chosenMembers.filter((id) => id !== userId);
    } else {
      this.chosenMembers = [...this.chosenMembers, userId];
    }
  }

  // Return a band member's user id as a plain string.
  memberId(member: NonNullable<Band['members']>[number]) {
    return String(typeof member.userId === 'string' ? member.userId : member.userId._id);
  }

  // Return a band member's name.
  memberName(member: NonNullable<Band['members']>[number]) {
    return typeof member.userId === 'string' ? member.userId : member.userId.name;
  }

  // Create the setlist and open it.
  createSetlist() {
    if (!this.name.trim()) {
      this.message.set('Setlist name is required.');
      return;
    }
    if (!this.dateValid) {
      this.message.set('Enter a real date as dd-mm-yyyy.');
      return;
    }
    this.saving.set(true);
    this.api
      .createSetlist(this.bandId, {
        name: this.name.trim(),
        venue: this.venue.trim() || undefined,
        date: this.date || undefined,
        members: this.chosenMembers,
      })
      .subscribe({
        next: (setlist) => this.router.navigate(['/setlists', setlist._id]),
        error: (error) => {
          this.saving.set(false);
          this.message.set(error.error?.message || 'Could not create the setlist.');
        },
      });
  }
}
