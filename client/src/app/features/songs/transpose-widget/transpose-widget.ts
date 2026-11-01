import { Component, EventEmitter, Input, OnInit, Output, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { transposeChord } from '@setlist/shared';
import { ApiService, Setlist } from '../../../core/api';

@Component({
  selector: 'app-transpose-widget',
  imports: [CommonModule, FormsModule],
  templateUrl: './transpose-widget.html',
  styleUrl: './transpose-widget.css',
})
export class TransposeWidgetComponent implements OnInit {
  @Input({ required: true }) songId = '';
  @Input() baseKey = 'C';
  @Input() setlistId = '';
  @Input() transposeSemitones = 0;
  @Input() canSave = true;
  @Output() setlistChanged = new EventEmitter<Setlist>();
  @Output() keyPreview = new EventEmitter<string>();
  @Output() semitonesPreview = new EventEmitter<number>();
  semitones = 0;
  result = '';
  message = signal('');
  messageType = signal<'success' | 'error'>('success');
  constructor(private readonly api: ApiService) {}

  // Start the box at the setlist's saved value, so Save does not reset the key to the original.
  ngOnInit() {
    this.semitones = this.transposeSemitones;
  }

  // Preview the new key using the shared music theory package.
  preview() {
    this.result = transposeChord(this.baseKey, Number(this.semitones));
    this.keyPreview.emit(this.result);
    this.semitonesPreview.emit(Number(this.semitones));
  }

  // Save the new key through the server after showing the local preview.
  transpose() {
    this.preview();
    if (!this.setlistId || !this.canSave) {
      this.message.set(
        this.canSave
          ? 'Open this song from a setlist to save a key.'
          : "You don't have permission to do that.",
      );
      this.messageType.set('error');
      return;
    }
    this.api.transposeSetlistSong(this.setlistId, this.songId, Number(this.semitones)).subscribe({
      next: (setlist) => this.setlistChanged.emit(setlist),
      error: (error) => {
        this.message.set(error.error?.message || 'Could not save the setlist key.');
        this.messageType.set('error');
      },
    });
  }
}
