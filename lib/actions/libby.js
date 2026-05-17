'use strict';

function getLibbyMetadata(id, upnpClass, serviceType) {
  return `<DIDL-Lite xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:upnp="urn:schemas-upnp-org:metadata-1-0/upnp/"
        xmlns:r="urn:schemas-rinconnetworks-com:metadata-1-0/" xmlns="urn:schemas-upnp-org:metadata-1-0/DIDL-Lite/">
        <item id="${id}" restricted="true"><upnp:class>${upnpClass}</upnp:class>
        <desc id="cdudn" nameSpace="urn:schemas-rinconnetworks-com:metadata-1-0/">SA_RINCON${serviceType}_X_#Svc${serviceType}-0-Token</desc></item></DIDL-Lite>`;
}

function libby(player, values) {
  const action = values[0];
  const libbyUri = values[1];
  const encodedLibbyUri = encodeURIComponent(libbyUri);
  const sid = player.system.getServiceId('Libby by OverDrive');
  const serviceType = player.system.getServiceType('Libby by OverDrive');

  let uri;
  let metadata;

  // Try different URI patterns based on content type
  // Pattern 1: Direct streaming (like Spotify tracks) - most likely
  if (libbyUri.startsWith('overdrive:audiobook:')) {
    uri = `x-sonos-overdrive:${encodedLibbyUri}?sid=${sid}&flags=8224&sn=1`;
    metadata = getLibbyMetadata(`00032020${encodedLibbyUri}`, 'object.item.audioItem.audioBook', serviceType);
  } 
  // Pattern 2: Container format (like albums/playlists)
  else if (libbyUri.startsWith('overdrive:collection:')) {
    uri = `x-rincon-cpcontainer:0004206c${encodedLibbyUri}`;
    metadata = getLibbyMetadata(`0004206c${encodedLibbyUri}`, 'object.container.playlistContainer', serviceType);
  }
  // Pattern 3: Alternative pattern (like Apple Music)
  else if (libbyUri.startsWith('libby:audiobook:')) {
    uri = `x-sonos-http:${encodedLibbyUri}.mp4?sid=${sid}&flags=8224&sn=1`;
    metadata = getLibbyMetadata(`00032020${encodedLibbyUri}`, 'object.item.audioItem.audioBook', serviceType);
  }
  // Default: assume audiobook with overdrive: prefix
  else {
    // Try to parse as audiobook ID
    uri = `x-sonos-overdrive:overdrive%3Aaudiobook%3A${encodedLibbyUri}?sid=${sid}&flags=8224&sn=1`;
    metadata = getLibbyMetadata(`00032020overdrive%3Aaudiobook%3A${encodedLibbyUri}`, 'object.item.audioItem.audioBook', serviceType);
  }

  if (action == 'queue') {
    return player.coordinator.addURIToQueue(uri, metadata);
  } else if (action == 'now') {
    var nextTrackNo = player.coordinator.state.trackNo + 1;
    let promise = Promise.resolve();
    return promise.then(() => player.coordinator.setAVTransport(`x-rincon-queue:${player.coordinator.uuid}#0`))
    .then(() => player.coordinator.addURIToQueue(uri, metadata, true, nextTrackNo))
    .then((addToQueueStatus) => player.coordinator.trackSeek(addToQueueStatus.firsttracknumberenqueued))
    .then(() => player.coordinator.play());
  } else if (action == 'next') {
    return player.coordinator.addURIToQueue(uri, metadata);
  } else {
    // Default: play now
    return player.coordinator.setAVTransportURI(uri, metadata).then(() => player.coordinator.play());
  }
}

// Simple play function for Libby audiobooks
function playLibby(player, values) {
  const libbyId = values[0];
  return libby(player, ['now', `overdrive:audiobook:${libbyId}`]);
}

// Test function to get Libby service info
function libbyInfo(player) {
  try {
    const sid = player.system.getServiceId('Libby by OverDrive');
    const serviceType = player.system.getServiceType('Libby by OverDrive');
    return Promise.resolve({
      status: 'success',
      service: 'Libby by OverDrive',
      serviceId: sid,
      serviceType: serviceType,
      note: 'Service found. URI patterns need to be discovered.'
    });
  } catch (error) {
    return Promise.resolve({
      status: 'error',
      error: error.message,
      note: 'Libby service not found or not configured in Sonos'
    });
  }
}

export default function (api) {
  api.registerAction('libby', libby);
  api.registerAction('playlibby', playLibby);
  api.registerAction('libbyinfo', libbyInfo);
}