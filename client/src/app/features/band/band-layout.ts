// FILE: client/src/app/features/band/band-layout.ts
// PURPOSE: One band's page: back link, band name, tab bar (Setlists | Songs | Members | Band settings) and the open tab.
import { Component, OnInit } from '@angular/core';
import { ActivatedRoute, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { BandContext } from './band-context';

@Component({
  selector: 'app-band-layout',
  imports: [RouterLink, RouterLinkActive, RouterOutlet],
  providers: [BandContext],
  templateUrl: './band-layout.html',
  styleUrl: './band-layout.css',
})
export class BandLayoutComponent implements OnInit {
  constructor(
    private readonly route: ActivatedRoute,
    readonly context: BandContext,
  ) {}

  // Load the band named in the URL once; the tabs read it from the shared context.
  ngOnInit() {
    this.context.load(this.route.snapshot.paramMap.get('bandId') ?? '');
  }
}
