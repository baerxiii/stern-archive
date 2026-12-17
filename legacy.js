(function () {
  function getParameter(name) {
    var query = window.location.search.substring(1).split("&");
    var i;
    for (i = 0; i < query.length; i++) {
      var pair = query[i].split("=");
      if (decodeURIComponent(pair[0].replace(/\+/g, " ")) === name) {
        return decodeURIComponent((pair[1] || "").replace(/\+/g, " "));
      }
    }
    return "";
  }

  function requestJSON(url, callback, apiKey) {
    var request = new XMLHttpRequest();
    var completed = false;
    function finish(error, data) {
      if (completed) return;
      completed = true;
      callback(error, data);
    }
    request.onreadystatechange = function () {
      if (request.readyState !== 4) return;
      if (request.status >= 200 && request.status < 300) {
        var data;
        try {
          data = JSON.parse(request.responseText);
        } catch (error) {
          finish(error);
          return;
        }
        finish(null, data);
      } else {
        finish(new Error("Request failed (" + request.status + ")."));
      }
    };
    request.onerror = function () {
      finish(new Error("The request could not be completed."));
    };
    request.open("GET", url, true);
    if (apiKey) request.setRequestHeader("apikey", apiKey);
    request.send(null);
  }

  function showError(text) {
    document.getElementById("catalogStatus").innerHTML = "";
    document.getElementById("catalogStatus").appendChild(document.createTextNode(text));
  }

  function makeArchiveLink(item) {
    var link = document.createElement("a");
    link.href = "legacy.html?archiveId=" + encodeURIComponent(item.archiveId) +
      "&title=" + encodeURIComponent(item.title || item.archiveId);
    link.appendChild(document.createTextNode(item.title || item.archiveId));
    return link;
  }

  function renderArchives(items) {
    var list = document.getElementById("archiveList");
    var search = document.getElementById("archiveSearch").value.toLowerCase();
    var count = 0;
    list.innerHTML = "";
    items.sort(function (a, b) {
      return String(a.year || "").localeCompare(String(b.year || ""));
    });
    items.forEach(function (item) {
      var text = (item.title + " " + item.year + " " + item.archiveId).toLowerCase();
      if (text.indexOf(search) === -1) return;
      var entry = document.createElement("li");
      entry.appendChild(makeArchiveLink(item));
      list.appendChild(entry);
      count++;
    });
    document.getElementById("catalogStatus").innerHTML =
      count ? count + " archive" + (count === 1 ? "" : "s") + " listed." : "No matching archives.";
  }

  function playFile(archiveId, file, audio, label) {
    var url = "https://archive.org/download/" + encodeURIComponent(archiveId) +
      "/" + encodeURIComponent(file.name);
    audio.src = url;
    label.innerHTML = "";
    label.appendChild(document.createTextNode("Now playing: " + file.name));
    try {
      audio.play();
    } catch (error) {
      label.appendChild(document.createTextNode(" Playback could not start. Tap Play on the audio controls."));
    }
  }

  function showArchive(archiveId, title) {
    document.getElementById("catalog").className = "hidden";
    document.getElementById("player").className = "";
    document.getElementById("archiveTitle").innerHTML = "";
    document.getElementById("archiveTitle").appendChild(document.createTextNode(title || archiveId));
    document.getElementById("archiveLink").href = "https://archive.org/details/" + encodeURIComponent(archiveId);
    document.getElementById("nowPlaying").innerHTML = "Loading episode list...";

    requestJSON("https://archive.org/metadata/" + encodeURIComponent(archiveId), function (error, data) {
      var list = document.getElementById("episodeList");
      var audio = document.getElementById("audioPlayer");
      var nowPlaying = document.getElementById("nowPlaying");
      var files;
      list.innerHTML = "";
      if (error) {
        nowPlaying.innerHTML = "Could not load this archive. Check the connection, or open the item on Internet Archive.";
        return;
      }
      files = (data.files || []).filter(function (file) {
        return file.name && /\.mp3$/i.test(file.name);
      });
      files.sort(function (a, b) {
        return a.name.localeCompare(b.name);
      });
      if (!files.length) {
        nowPlaying.innerHTML = "No MP3 episodes were found in this archive.";
        return;
      }
      nowPlaying.innerHTML = "Select an episode, then use the audio controls to play.";
      files.forEach(function (file) {
        var entry = document.createElement("li");
        var button = document.createElement("button");
        button.type = "button";
        button.appendChild(document.createTextNode(file.name));
        button.onclick = function () {
          playFile(archiveId, file, audio, nowPlaying);
        };
        entry.appendChild(button);
        list.appendChild(entry);
      });
    });
  }

  var archiveId = getParameter("archiveId");
  if (archiveId) {
    showArchive(archiveId, getParameter("title"));
    return;
  }

  document.getElementById("archiveSearch").onkeyup = function () {
    if (window.archiveItems) renderArchives(window.archiveItems);
  };
  requestJSON("library.json", function (error, items) {
    if (error || !items || !items.length) {
      showError("Could not load the archive list. Reload the page to try again.");
      return;
    }
    var config = window.STERN_ARCHIVE_CONFIG || {};
    if (!config.supabaseUrl || !config.supabaseAnonKey) {
      window.archiveItems = items;
      renderArchives(items);
      return;
    }

    var sharedArchives = [];
    var hiddenArchives = [];
    var remoteFailed = false;
    var requestsRemaining = 2;
    function finishSharedLibrary() {
      var hidden = {};
      hiddenArchives.forEach(function (item) {
        hidden[item.archive_id] = true;
      });
      window.archiveItems = items.filter(function (item) {
        return !hidden[item.archiveId];
      }).concat(sharedArchives).map(function (item) {
        return {
          archiveId: item.archiveId || item.archive_id,
          title: item.title,
          year: item.year,
          category: item.category
        };
      });
      renderArchives(window.archiveItems);
      if (remoteFailed) {
        document.getElementById("notice").innerHTML =
          "Some shared archives could not be loaded. The built-in archive list is still available.";
      }
    }
    function sharedResponse(error, data, target) {
      if (error || !data || Object.prototype.toString.call(data) !== "[object Array]") {
        remoteFailed = true;
      } else {
        target(data);
      }
      requestsRemaining--;
      if (!requestsRemaining) finishSharedLibrary();
    }
    var apiRoot = config.supabaseUrl.replace(/\/$/, "") + "/rest/v1/";
    requestJSON(apiRoot + "custom_library?select=archive_id,title,year,category&order=created_at.asc",
      function (error, data) {
        sharedResponse(error, data, function (rows) {
          sharedArchives = rows;
        });
      }, config.supabaseAnonKey);
    requestJSON(apiRoot + "hidden_default_archives?select=archive_id",
      function (error, data) {
        sharedResponse(error, data, function (rows) {
          hiddenArchives = rows;
        });
      }, config.supabaseAnonKey);
  });
})();
