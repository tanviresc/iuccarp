import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { MeetupDto } from '@iuccarp/shared';
import { Building2, Calendar, Clock, ExternalLink, MapPin, Plus } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { PageHero } from '@/components/ui/PageHero';
import { useAuth } from '@/features/auth/AuthContext';
import { apiFetch, ApiError } from '@/lib/api';

export function MeetupPage() {
  const { data } = useAuth();
  const queryClient = useQueryClient();
  const role = data?.user.role;
  const userId = data?.user.userId;

  const [banner, setBanner] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  // Admin: create meetup dialog
  const [meetupOpen, setMeetupOpen] = useState(false);
  const [mTitle, setMTitle] = useState('');
  const [mDate, setMDate] = useState('');
  const [mVenue, setMVenue] = useState('');

  // Alumni: register showcase dialog
  const [showcaseMeetupId, setShowcaseMeetupId] = useState<number | null>(null);
  const [scName, setScName] = useState('');
  const [scDesc, setScDesc] = useState('');
  const [scWebsite, setScWebsite] = useState('');

  // Alumni: add 1-on-1 slot dialog
  const [slotShowcaseId, setSlotShowcaseId] = useState<number | null>(null);
  const [slotStart, setSlotStart] = useState('');
  const [slotEnd, setSlotEnd] = useState('');

  // Student: book slot dialog
  const [bookSlotId, setBookSlotId] = useState<number | null>(null);
  const [bookPurpose, setBookPurpose] = useState('');

  const meetupsQuery = useQuery({
    queryKey: ['alumni', 'meetups'],
    queryFn: () => apiFetch<{ items: MeetupDto[] }>('/api/v1/alumni/meetups'),
  });

  const refresh = () => queryClient.invalidateQueries({ queryKey: ['alumni', 'meetups'] });

  const createMeetupMutation = useMutation({
    mutationFn: () =>
      apiFetch('/api/v1/alumni/meetups', {
        method: 'POST',
        body: JSON.stringify({
          title: mTitle,
          eventDate: mDate,
          venue: mVenue.trim() || null,
          registrationOpen: true,
        }),
      }),
    onSuccess: () => {
      setMeetupOpen(false);
      setMTitle('');
      setMDate('');
      setMVenue('');
      setBanner({ kind: 'ok', text: 'Meetup schedule created.' });
      void refresh();
    },
    onError: (err) => {
      setBanner({ kind: 'err', text: err instanceof ApiError ? err.message : 'Failed to create meetup' });
    },
  });

  const toggleMeetupMutation = useMutation({
    mutationFn: ({ meetupId, registrationOpen }: { meetupId: number; registrationOpen: boolean }) =>
      apiFetch(`/api/v1/alumni/meetups/${meetupId}`, {
        method: 'PATCH',
        body: JSON.stringify({ registrationOpen }),
      }),
    onSuccess: () => {
      setBanner({ kind: 'ok', text: 'Meetup registration status updated.' });
      void refresh();
    },
    onError: (err) => {
      setBanner({ kind: 'err', text: err instanceof ApiError ? err.message : 'Update failed' });
    },
  });

  const rsvpMutation = useMutation({
    mutationFn: (meetupId: number) =>
      apiFetch(`/api/v1/alumni/meetups/${meetupId}/rsvp`, { method: 'POST' }),
    onSuccess: () => {
      setBanner({ kind: 'ok', text: 'Meetup RSVP confirmed!' });
      void refresh();
    },
    onError: (err) => {
      setBanner({ kind: 'err', text: err instanceof ApiError ? err.message : 'RSVP failed' });
    },
  });

  const showcaseMutation = useMutation({
    mutationFn: () =>
      apiFetch(`/api/v1/alumni/meetups/${showcaseMeetupId}/showcases`, {
        method: 'POST',
        body: JSON.stringify({
          businessName: scName,
          description: scDesc.trim() || null,
          website: scWebsite.trim() || null,
        }),
      }),
    onSuccess: () => {
      setShowcaseMeetupId(null);
      setScName('');
      setScDesc('');
      setScWebsite('');
      setBanner({ kind: 'ok', text: 'Business showcase registered!' });
      void refresh();
    },
    onError: (err) => {
      setBanner({ kind: 'err', text: err instanceof ApiError ? err.message : 'Failed to register showcase' });
    },
  });

  const addSlotMutation = useMutation({
    mutationFn: () =>
      apiFetch(`/api/v1/alumni/showcases/${slotShowcaseId}/slots`, {
        method: 'POST',
        body: JSON.stringify({
          startAt: new Date(slotStart).toISOString(),
          endAt: new Date(slotEnd).toISOString(),
        }),
      }),
    onSuccess: () => {
      setSlotShowcaseId(null);
      setSlotStart('');
      setSlotEnd('');
      setBanner({ kind: 'ok', text: '1-on-1 networking slot added.' });
      void refresh();
    },
    onError: (err) => {
      setBanner({ kind: 'err', text: err instanceof ApiError ? err.message : 'Failed to create slot' });
    },
  });

  const cancelSlotMutation = useMutation({
    mutationFn: (slotId: number) =>
      apiFetch(`/api/v1/alumni/slots/${slotId}/cancel`, { method: 'POST' }),
    onSuccess: () => {
      setBanner({ kind: 'ok', text: 'Slot cancelled.' });
      void refresh();
    },
    onError: (err) => {
      setBanner({ kind: 'err', text: err instanceof ApiError ? err.message : 'Failed to cancel slot' });
    },
  });

  const bookSlotMutation = useMutation({
    mutationFn: () =>
      apiFetch(`/api/v1/alumni/slots/${bookSlotId}/book`, {
        method: 'POST',
        body: JSON.stringify({ purpose: bookPurpose.trim() || null }),
      }),
    onSuccess: () => {
      setBookSlotId(null);
      setBookPurpose('');
      setBanner({ kind: 'ok', text: '1-on-1 slot booked! Confirmation sent to both parties.' });
      void refresh();
    },
    onError: (err) => {
      setBookSlotId(null);
      setBanner({ kind: 'err', text: err instanceof ApiError ? err.message : 'Booking failed' });
      void refresh();
    },
  });

  const meetups = meetupsQuery.data?.items ?? [];

  return (
    <div className="space-y-6">
      <PageHero
        area="alumni"
        eyebrow="CAMPUS MEETUPS & SHOWCASES"
        title="Annual Student-Alumni Meetup"
        subtitle="RSVP for campus meetups, browse alumni startups and showcases, and reserve 1-on-1 mentoring sessions."
        stats={[{ label: 'Scheduled Meetups', value: String(meetups.length) }]}
        actions={
          role === 'admin' ? (
            <Button
              type="button"
              onClick={() => setMeetupOpen(true)}
              className="rounded-full bg-white text-[#000055] hover:bg-indigo-50"
            >
              <Plus className="mr-1.5 h-4 w-4" />
              Configure Meetup
            </Button>
          ) : undefined
        }
      />

      {banner && (
        <div
          className={
            banner.kind === 'ok'
              ? 'rounded-lg border border-emerald-500/40 bg-emerald-500/10 p-3 text-sm text-emerald-700 dark:text-emerald-300'
              : 'rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive'
          }
        >
          {banner.text}
        </div>
      )}

      {meetupsQuery.isLoading ? (
        <p className="text-sm text-muted-foreground">Loading meetup schedule...</p>
      ) : meetups.length === 0 ? (
        <Card>
          <CardContent className="py-10 text-center text-sm text-muted-foreground">
            No meetups configured yet.
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-6">
          {meetups.map((m) => (
            <Card key={m.meetupId}>
              <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <CardTitle className="text-xl">{m.title}</CardTitle>
                    <Badge variant={m.registrationOpen ? 'default' : 'secondary'}>
                      {m.registrationOpen ? 'Registration Open' : 'Registration Closed'}
                    </Badge>
                    <Badge variant="outline">RSVPs: {m.rsvpCount}</Badge>
                  </div>
                  <CardDescription className="mt-1 flex flex-wrap items-center gap-3">
                    <span className="inline-flex items-center gap-1">
                      <Calendar className="h-3.5 w-3.5" />
                      {m.eventDate}
                    </span>
                    {m.venue && (
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="h-3.5 w-3.5" />
                        {m.venue}
                      </span>
                    )}
                  </CardDescription>
                </div>

                <div className="flex flex-wrap gap-2">
                  {role === 'student' && (
                    m.hasRsvped ? (
                      <Badge variant="secondary">RSVP Confirmed</Badge>
                    ) : (
                      <Button
                        type="button"
                        size="sm"
                        disabled={!m.registrationOpen || rsvpMutation.isPending}
                        onClick={() => rsvpMutation.mutate(m.meetupId)}
                      >
                        RSVP to Meetup
                      </Button>
                    )
                  )}
                  {role === 'alumni' && m.registrationOpen && (
                    <Button
                      type="button"
                      size="sm"
                      onClick={() => setShowcaseMeetupId(m.meetupId)}
                    >
                      <Building2 className="mr-1.5 h-4 w-4" />
                      Register Business Showcase
                    </Button>
                  )}
                  {role === 'admin' && (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        toggleMeetupMutation.mutate({
                          meetupId: m.meetupId,
                          registrationOpen: !m.registrationOpen,
                        })
                      }
                    >
                      {m.registrationOpen ? 'Close Registration' : 'Reopen Registration'}
                    </Button>
                  )}
                </div>
              </CardHeader>

              <CardContent className="space-y-4">
                <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
                  Alumni Business Showcases & 1-on-1 Slots
                </h2>
                {m.showcases.length === 0 ? (
                  <p className="text-sm text-muted-foreground">
                    No alumni business showcases registered for this meetup yet.
                  </p>
                ) : (
                  <div className="grid gap-4 lg:grid-cols-2">
                    {m.showcases.map((sc) => (
                      <div key={sc.showcaseId} className="space-y-3 rounded-lg border p-4">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <h3 className="font-semibold">{sc.businessName}</h3>
                            <p className="text-xs text-muted-foreground">
                              Host: {sc.alumnusName}
                              {sc.alumnusOrganization ? ` (${sc.alumnusOrganization})` : ''}
                            </p>
                          </div>
                          {role === 'alumni' && sc.alumnusId === userId && (
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              onClick={() => {
                                const startDefault = `${m.eventDate}T10:00`;
                                const endDefault = `${m.eventDate}T10:20`;
                                setSlotShowcaseId(sc.showcaseId);
                                setSlotStart(startDefault);
                                setSlotEnd(endDefault);
                              }}
                            >
                              <Plus className="mr-1 h-3.5 w-3.5" />
                              Add Slot
                            </Button>
                          )}
                        </div>
                        {sc.description && (
                          <p className="text-sm text-muted-foreground">{sc.description}</p>
                        )}
                        {sc.website && (
                          <a
                            href={sc.website}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 text-xs font-medium text-primary underline"
                          >
                            Website
                            <ExternalLink className="h-3 w-3" />
                          </a>
                        )}

                        <div className="space-y-2 border-t pt-3">
                          <p className="text-xs font-medium text-muted-foreground">
                            1-on-1 Networking Slots
                          </p>
                          {sc.slots.length === 0 ? (
                            <p className="text-xs text-muted-foreground">No slots published yet.</p>
                          ) : (
                            <div className="space-y-1.5">
                              {sc.slots.map((sl) => (
                                <div
                                  key={sl.slotId}
                                  className="flex flex-wrap items-center justify-between gap-2 rounded-md bg-muted/40 px-3 py-2 text-xs"
                                >
                                  <span className="inline-flex items-center gap-1.5">
                                    <Clock className="h-3.5 w-3.5" />
                                    {new Date(sl.startAt).toLocaleString()} —{' '}
                                    {new Date(sl.endAt).toLocaleTimeString()}
                                  </span>
                                  <div className="flex items-center gap-2">
                                    <Badge
                                      variant={
                                        sl.status === 'open'
                                          ? 'default'
                                          : sl.status === 'booked'
                                            ? 'secondary'
                                            : 'outline'
                                      }
                                    >
                                      {sl.bookedByMe ? 'Booked by you' : sl.status}
                                    </Badge>
                                    {role === 'student' && sl.status === 'open' && (
                                      <Button
                                        type="button"
                                        size="sm"
                                        onClick={() => {
                                          setBookSlotId(sl.slotId);
                                          setBookPurpose('');
                                        }}
                                      >
                                        Book Slot
                                      </Button>
                                    )}
                                    {role === 'alumni' &&
                                      sc.alumnusId === userId &&
                                      sl.status === 'open' && (
                                        <Button
                                          type="button"
                                          size="sm"
                                          variant="ghost"
                                          onClick={() => cancelSlotMutation.mutate(sl.slotId)}
                                        >
                                          Cancel
                                        </Button>
                                      )}
                                  </div>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Admin Create Meetup Dialog */}
      <Dialog open={meetupOpen} onOpenChange={setMeetupOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Configure Annual Meetup</DialogTitle>
            <DialogDescription>Schedule a campus Student-Alumni Meetup event.</DialogDescription>
          </DialogHeader>
          <form
            onSubmit={(e: FormEvent) => {
              e.preventDefault();
              createMeetupMutation.mutate();
            }}
            className="space-y-3"
          >
            <div className="space-y-1">
              <Label htmlFor="mu-title">Event Title</Label>
              <Input
                id="mu-title"
                required
                value={mTitle}
                onChange={(e) => setMTitle(e.target.value)}
                placeholder="Annual EWU Student-Alumni Meetup"
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="mu-date">Event Date</Label>
              <Input
                id="mu-date"
                type="date"
                required
                value={mDate}
                onChange={(e) => setMDate(e.target.value)}
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="mu-venue">Venue</Label>
              <Input
                id="mu-venue"
                value={mVenue}
                onChange={(e) => setMVenue(e.target.value)}
                placeholder="EWU Main Auditorium"
              />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setMeetupOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={createMeetupMutation.isPending}>
                Create Meetup
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Alumni Register Showcase Dialog */}
      <Dialog
        open={Boolean(showcaseMeetupId)}
        onOpenChange={(open) => !open && setShowcaseMeetupId(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Register Business Showcase</DialogTitle>
            <DialogDescription>Showcase your venture or advisory booth at the meetup.</DialogDescription>
          </DialogHeader>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              showcaseMutation.mutate();
            }}
            className="space-y-3"
          >
            <div className="space-y-1">
              <Label htmlFor="sc-name">Business / Booth Name</Label>
              <Input
                id="sc-name"
                required
                value={scName}
                onChange={(e) => setScName(e.target.value)}
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="sc-web">Website</Label>
              <Input
                id="sc-web"
                type="url"
                value={scWebsite}
                onChange={(e) => setScWebsite(e.target.value)}
                placeholder="https://..."
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="sc-desc">Description</Label>
              <textarea
                id="sc-desc"
                rows={3}
                value={scDesc}
                onChange={(e) => setScDesc(e.target.value)}
                className="flex w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
              />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setShowcaseMeetupId(null)}>
                Cancel
              </Button>
              <Button type="submit" disabled={showcaseMutation.isPending}>
                Register Showcase
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Alumni Add Slot Dialog */}
      <Dialog
        open={Boolean(slotShowcaseId)}
        onOpenChange={(open) => !open && setSlotShowcaseId(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add 1-on-1 Slot</DialogTitle>
            <DialogDescription>Students can book one open slot without double-booking.</DialogDescription>
          </DialogHeader>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              addSlotMutation.mutate();
            }}
            className="space-y-3"
          >
            <div className="space-y-1">
              <Label htmlFor="sl-start">Start Time</Label>
              <Input
                id="sl-start"
                type="datetime-local"
                required
                value={slotStart}
                onChange={(e) => setSlotStart(e.target.value)}
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="sl-end">End Time</Label>
              <Input
                id="sl-end"
                type="datetime-local"
                required
                value={slotEnd}
                onChange={(e) => setSlotEnd(e.target.value)}
              />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setSlotShowcaseId(null)}>
                Cancel
              </Button>
              <Button type="submit" disabled={addSlotMutation.isPending}>
                Add Slot
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Student Book Slot Dialog */}
      <Dialog open={Boolean(bookSlotId)} onOpenChange={(open) => !open && setBookSlotId(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Book 1-on-1 Slot</DialogTitle>
            <DialogDescription>
              Bookings use database row locking to guarantee only one student can claim each slot.
            </DialogDescription>
          </DialogHeader>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              bookSlotMutation.mutate();
            }}
            className="space-y-3"
          >
            <div className="space-y-1">
              <Label htmlFor="bk-purpose">Discussion Purpose (Optional)</Label>
              <Input
                id="bk-purpose"
                value={bookPurpose}
                onChange={(e) => setBookPurpose(e.target.value)}
                placeholder="e.g. Portfolio feedback or backend internship guidance"
              />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setBookSlotId(null)}>
                Cancel
              </Button>
              <Button type="submit" disabled={bookSlotMutation.isPending}>
                {bookSlotMutation.isPending ? 'Booking...' : 'Confirm Booking'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
