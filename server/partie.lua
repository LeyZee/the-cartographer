-- Opens a new game on the map that comes from The Cartographer, then leaves everything to the player.
-- With one lord to play, the game goes straight to the first turn. With several, it stops at their list : the choice belongs to the player.
-- With several peoples, the first one is opened : before that, the game writes "dy_race_name" where the name of a people should be.
-- The Cartographer fills in the campaign, its area and the name of the journal, and takes this pack away when the game closes.
_G.suppress_intro_movie = true;
local CAMPAIGN, AREA, JOURNAL = "--[[CAMPAIGN]]", "--[[AREA]]", "--[[JOURNAL]]";
local ALONE = "--[[LORDS]]" == "1";		-- one lord in the whole menu, whatever the page shows at first
local ROAD = {
	{"main", "button_campaign"},
	{"main", "button_start_campaign_new"},
	{"campaign_select_new", "CcoCampaignMapPlayableAreaRecord" .. AREA, "button_campaign_entry"}
};
local DONE = "sbool_the_cartographer_opened";
local step, tries, chosen, opened, empty, tick = 0, 0, false, false, 0, nil;

local function note(text)
	pcall(function()
		local file = io.open(JOURNAL, "a");
		if file then file:write(text .. "\n"); file:close(); end;
	end);
end;

local function shown(component)
	return component and component:Visible() and component:VisibleFromRoot();
end;

local function lords(root)
	for i = 0, root:ChildCount() - 1 do
		local screen = UIComponent(root:Find(i));
		if screen:Visible() then
			local list = find_uicomponent(screen, "lord_select_list", "list_box");
			if shown(list) then
				local found = {};
				for j = 0, list:ChildCount() - 1 do
					local button = find_uicomponent(UIComponent(list:Find(j)), "lord_button");
					if shown(button) then table.insert(found, button); end;
				end;
				return found;
			end;
		end;
	end;
	return nil;
end;

local function races(root)
	local list, seen = find_uicomponent(root, "campaign_select_new", "culture_list"), {};
	for i = 0, list and list:ChildCount() - 1 or -1 do		-- the game keeps a hidden model in its own list
		local people = UIComponent(list:Find(i));
		if shown(people) then table.insert(seen, people); end;
	end;
	return seen;
end;

local function press(people)
	for i = 0, people:ChildCount() - 1 do
		local child = UIComponent(people:Find(i));
		if string.find(string.lower(child:Id()), "button") then people = child; break; end;
	end;
	people:SimulateLClick();
end;

local function look()
	tries = tries + 1;
	if tries > 60 then note("the menu did not show the map"); return; end;
	local root = core:get_ui_root();
	local found = lords(root);

	if not found then
		for i = step + 1, #ROAD do
			local button = find_uicomponent(root, unpack(ROAD[i]));
			if shown(button) then button:SimulateLClick(); step = i; break; end;
		end;
	elseif not chosen then
		local peoples = races(root);
		if #found == 0 then empty = empty + 1; end;
		if #peoples > 1 and #found == 0 and empty < 5 then		-- the menu opens on the people of the lord with a laurel, a moment later
			opened = false;
		elseif #peoples > 1 and #found == 0 and not opened then
			press(peoples[1]); opened = true;
		elseif #found == 1 and ALONE then
			found[1]:SimulateLClick(); chosen = true;
		elseif #found > 0 or #peoples > 1 then
			note("campaign opened");		-- several lords : the player chooses
			return;
		elseif #peoples == 1 then		-- one people only : its lords come at once
			press(peoples[1]);
		end;
	else
		local start = find_uicomponent(root, "campaign_select_new", "button_start_parent", "button_start_campaign");
		if shown(start) then
			if tostring(start:GetProperty("campaign_key")) ~= CAMPAIGN then note("the menu shows another campaign"); return; end;
			core:svr_save_bool(DONE, true);
			note("campaign opened");
			start:SimulateLClick();
			return;
		end;
	end;
	core:get_tm():real_callback(tick, 1000);
end;

tick = function()
	local good, why = pcall(look);
	if not good then note("menu: " .. tostring(why)); core:get_tm():real_callback(tick, 2000); end;
end;

core:add_ui_created_callback(function()
	if core:svr_load_bool(DONE) then return; end;		-- back at the menu after playing : nothing is pressed any more
	core:get_tm():real_callback(tick, 2000);
end);
