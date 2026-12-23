
class FestivalItem {
  constructor(id, title, day) {
    this.id = Number(id);
    this.title = title;
    this.day = Number(day);
  }

  getLabel() {
    return `${this.title} — დღე ${this.day}`;
  }
}


class Concert extends FestivalItem {
  constructor(id, title, day, start, end, stage) {
    super(id, title, day);
    this.start = start;
    this.end = end;
    this.stage = stage;
  }

  getTimeLabel() {
    return `${this.start} — ${this.end}`;
  }
}


class Ticket {
  constructor(type, price, quantity) {
    this.type = type;
    this.price = Number(price);
    this.quantity = Number(quantity);
  }

  getTotal() {
    return this.price * this.quantity;
  }
}


function createBookingCounter() {
  let bookingCount = 0;

  return function countNextBooking() {
    bookingCount += 1;
    return bookingCount;
  };
}

const countBooking = createBookingCounter();


const state = {
  artists: [],
  concerts: [],
  selectedGenre: 'all',
  selectedDay: 1,
  savedIds: JSON.parse(localStorage.getItem('echoSavedSchedule') || '[]')
};


const getElement = (selector) => document.querySelector(selector);
const getAllElements = (selector) => [...document.querySelectorAll(selector)];


async function loadJSON(filePath) {
  try {
    const response = await fetch(filePath);

    if (!response.ok) {
      throw new Error(`მონაცემების ჩატვირთვა ვერ მოხერხდა: ${response.status}`);
    }

    return await response.json();
  } catch (error) {
    console.error(error);
    showToast('მონაცემები ვერ ჩაიტვირთა. შეამოწმე Live Server.');
    throw error;
  }
}


async function initializeApp() {
  try {
    const [artists, schedule] = await Promise.all([
      loadJSON(DATA_URLS.artists),
      loadJSON(DATA_URLS.schedule)
    ]);

    state.artists = artists;
    state.concerts = schedule.map((item) => new Concert(
      item.id,
      item.artist,
      item.day,
      item.start,
      item.end,
      item.stage
    ));

    renderArtists();
    renderSchedule();
    renderPersonalSchedule();
    updateSavedCount();
  } catch (error) {
    getElement('#artistGrid').innerHTML =
      '<p class="loading-state">არტისტების ჩატვირთვა ვერ მოხერხდა. სცადე გვერდის თავიდან გახსნა.</p>';
    getElement('#scheduleList').innerHTML =
      '<p class="loading-state">განრიგის ჩატვირთვა ვერ მოხერხდა.</p>';
  }
}

function getFilteredArtists() {
  const searchText = getElement('#artistSearch').value.trim().toLowerCase();

  return state.artists.filter((artist) => {
    const matchesGenre = state.selectedGenre === 'all' || artist.genre === state.selectedGenre;
    const matchesSearch = artist.name.toLowerCase().includes(searchText) ||
      artist.country.toLowerCase().includes(searchText);

    return matchesGenre && matchesSearch;
  });
}


function renderArtists() {
  const artists = getFilteredArtists();
  const artistGrid = getElement('#artistGrid');

  if (artists.length === 0) {
    artistGrid.innerHTML = '<div class="empty-state">ასეთი არტისტი ვერ მოიძებნა.</div>';
    return;
  }

  artistGrid.innerHTML = artists.map((artist) => `
    <article class="artist-card">
      <div class="artist-art" style="--glow: ${artist.color}"></div>
      <span class="artist-number">#${String(artist.id).padStart(2, '0')} / ${artist.country}</span>
      <span class="artist-genre">${artist.genre}</span>
      <h3>${artist.name}</h3>
      <p>${artist.stage}</p>
    </article>
  `).join('');
}


function renderSchedule() {
  const dayConcerts = state.concerts.filter((concert) => concert.day === state.selectedDay);

  getElement('#scheduleList').innerHTML = dayConcerts.map((concert) => {
    const isSaved = state.savedIds.includes(concert.id);

    return `
      <article class="schedule-row">
        <div class="set-time">${concert.getTimeLabel()}</div>
        <div class="set-info">
          <h3>${concert.title}</h3>
          <p>LIVE PERFORMANCE · DAY ${concert.day}</p>
        </div>
        <div class="stage-name">${concert.stage}</div>
        <button class="save-set ${isSaved ? 'saved' : ''}" data-id="${concert.id}">
          ${isSaved ? '✓ ADDED' : '+ MY SCHEDULE'}
        </button>
      </article>
    `;
  }).join('');
}


function timeToMinutes(time) {
  const [hours, minutes] = time.split(':').map(Number);
  return hours * 60 + minutes;
}


function hasScheduleConflict(newConcert, savedConcerts) {
  const newStart = timeToMinutes(newConcert.start);
  let newEnd = timeToMinutes(newConcert.end);

  if (newEnd <= newStart) {
    newEnd += 24 * 60;
  }

  return savedConcerts.some((concert) => {
    if (concert.day !== newConcert.day || concert.id === newConcert.id) {
      return false;
    }

    const savedStart = timeToMinutes(concert.start);
    let savedEnd = timeToMinutes(concert.end);

    if (savedEnd <= savedStart) {
      savedEnd += 24 * 60;
    }

    return newStart < savedEnd && savedStart < newEnd;
  });
}


function toggleSavedConcert(id) {
  const concert = state.concerts.find((item) => item.id === id);

  if (!concert) {
    showToast('კონცერტი ვერ მოიძებნა.');
    return;
  }

  const isAlreadySaved = state.savedIds.includes(id);

  if (isAlreadySaved) {
    state.savedIds = state.savedIds.filter((savedId) => savedId !== id);
    getElement('#conflictMessage').textContent = '';
    showToast('კონცერტი პირადი განრიგიდან წაიშალა.');
  } else {
    const savedConcerts = state.concerts.filter((item) => state.savedIds.includes(item.id));

    if (hasScheduleConflict(concert, savedConcerts)) {
      getElement('#conflictMessage').textContent =
        'ამ დროს სხვა კონცერტიც გაქვს არჩეული. ჯერ ერთი კონცერტი წაშალე ან სხვა დრო აირჩიე.';
      showToast('კონცერტების დრო ერთმანეთს ემთხვევა.');
      return;
    }

    state.savedIds.push(id);
    getElement('#conflictMessage').textContent = '';
    showToast('კონცერტი შენს განრიგს დაემატა.');
  }

  localStorage.setItem('echoSavedSchedule', JSON.stringify(state.savedIds));
  renderSchedule();
  renderPersonalSchedule();
  updateSavedCount();
}

function renderPersonalSchedule() {
  const savedConcerts = state.concerts
    .filter((concert) => state.savedIds.includes(concert.id))
    .sort((first, second) => first.day - second.day || first.start.localeCompare(second.start));

  getElement('#personalTotal').textContent = savedConcerts.length;

  if (savedConcerts.length === 0) {
    getElement('#personalList').innerHTML = `
      <div class="empty-state">
        <i class="fa-regular fa-calendar"></i>
        <h3>YOUR STORY STARTS HERE.</h3>
        <p>განრიგიდან დაამატე ის კონცერტები, რომლებზეც დასწრება გინდა.</p>
        <a class="btn btn-outline" href="#schedule">EXPLORE SCHEDULE</a>
      </div>
    `;
    return;
  }

  getElement('#personalList').innerHTML = savedConcerts.map((concert) => `
    <article class="schedule-row">
      <div class="set-time">DAY ${concert.day}<br>${concert.getTimeLabel()}</div>
      <div class="set-info">
        <h3>${concert.title}</h3>
        <p>${concert.stage}</p>
      </div>
      <div class="stage-name">SAVED SET</div>
      <button class="save-set saved remove-set" data-id="${concert.id}">REMOVE ×</button>
    </article>
  `).join('');
}


function updateSavedCount() {
  getElement('#savedCount').textContent = state.savedIds.length;
}


let toastTimeout;

function showToast(message) {
  const toast = getElement('#toast');
  toast.textContent = message;
  toast.classList.add('show');

  clearTimeout(toastTimeout);
  toastTimeout = setTimeout(() => toast.classList.remove('show'), 2600);
}


function calculateTicketTotal() {
  const selectedTicket = getElement('input[name="ticketType"]:checked');
  const ticket = new Ticket(selectedTicket.value, selectedTicket.dataset.price, getElement('#quantity').value);

  getElement('#totalPrice').textContent = `₾${ticket.getTotal().toLocaleString('en-US')}`;

  getAllElements('.ticket-card').forEach((card) => {
    const radioButton = card.querySelector('input');
    card.classList.toggle('selected', radioButton.checked);
  });
}


function saveBooking() {
  try {
    const selectedTicket = getElement('input[name="ticketType"]:checked');
    const ticket = new Ticket(selectedTicket.value, selectedTicket.dataset.price, getElement('#quantity').value);
    const bookingNumber = countBooking();
    const booking = {
      id: Date.now(),
      name: getElement('#fullName').value.trim(),
      email: getElement('#email').value.trim(),
      type: selectedTicket.parentElement.querySelector('strong').textContent,
      quantity: ticket.quantity,
      total: ticket.getTotal(),
      bookingNumber,
      createdAt: new Date().toISOString()
    };

    const bookings = JSON.parse(localStorage.getItem('echoBookings') || '[]');
    bookings.push(booking);
    localStorage.setItem('echoBookings', JSON.stringify(bookings));

    getElement('#bookingMessage').textContent =
      `ჯავშანი წარმატებით შეინახა. შენი დემო ჯავშნის ნომერია ECHO-${bookingNumber}.`;

    getElement('#bookingForm').reset();
    calculateTicketTotal();
  } catch (error) {
    console.error('ჯავშნის შენახვისას შეცდომა:', error);
    getElement('#bookingMessage').textContent = 'ჯავშნის შენახვა ვერ მოხერხდა. სცადე თავიდან.';
  }
}

getElement('#genreFilters').addEventListener('click', (event) => {
  const button = event.target.closest('[data-genre]');

  if (!button) return;

  state.selectedGenre = button.dataset.genre;
  getAllElements('.filter-btn').forEach((item) => {
    item.classList.toggle('active', item === button);
  });

  renderArtists();
});

getElement('#artistSearch').addEventListener('input', renderArtists);


getElement('#dayTabs').addEventListener('click', (event) => {
  const button = event.target.closest('[data-day]');

  if (!button) return;

  state.selectedDay = Number(button.dataset.day);
  getAllElements('.day-tab').forEach((tab) => {
    tab.classList.toggle('active', tab === button);
  });

  renderSchedule();
});


getElement('#scheduleList').addEventListener('click', (event) => {
  const button = event.target.closest('[data-id]');
  if (button) toggleSavedConcert(Number(button.dataset.id));
});


getElement('#personalList').addEventListener('click', (event) => {
  const button = event.target.closest('.remove-set');
  if (button) toggleSavedConcert(Number(button.dataset.id));
});


getAllElements('input[name="ticketType"]').forEach((input) => {
  input.addEventListener('change', calculateTicketTotal);
});
getElement('#quantity').addEventListener('change', calculateTicketTotal);

$(function () {

  $('.hero-content').hide().fadeIn(1000);

  $('.section-heading').each(function (index) {
    $(this).css('opacity', 0).delay(index * 120).animate({ opacity: 1 }, 650);
  });

  $(document)
    .on('mouseenter', '.artist-card', function () {
      $(this).stop(true).animate({ opacity: 0.8 }, 180);
    })
    .on('mouseleave', '.artist-card', function () {
      $(this).stop(true).animate({ opacity: 1 }, 180);
    });


  $('#menuToggle').on('click', function () {
    $('#mainNav').stop(true, true).slideToggle(180).toggleClass('open');
  });

  $('.main-nav a').on('click', function () {
    $('#mainNav').removeClass('open').removeAttr('style');
    $('.nav-link').removeClass('active');
    $(this).addClass('active');
  });

  $('#bookingForm').validate({
    rules: {
      fullName: {
        required: true,
        minlength: 3
      },
      email: {
        required: true,
        email: true
      }
    },
    messages: {
      fullName: {
        required: 'გთხოვ, შეიყვანე სახელი და გვარი.',
        minlength: 'სახელი მინიმუმ 3 სიმბოლოს უნდა შეიცავდეს.'
      },
      email: {
        required: 'გთხოვ, შეიყვანე ელფოსტა.',
        email: 'შეიყვანე სწორი ელფოსტის მისამართი.'
      }
    },
    errorElement: 'small',
    errorClass: 'error-text',
    errorPlacement: function (error, element) {
      error.insertAfter(element);
    },
    submitHandler: function () {
      saveBooking();
      return false;
    }
  });
});

calculateTicketTotal();
initializeApp();
