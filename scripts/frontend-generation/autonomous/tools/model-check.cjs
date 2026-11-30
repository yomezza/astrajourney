const assert = require("node:assert/strict");
require("../data/world.js");
require("../data/frontier.js");
require("../data/buildings.js");
require("../js/world.js");
const W = globalThis.AstraWorld;

for (const [id, expected] of Object.entries(W.data.serverPaths))
  assert.deepEqual(W.path(W.data.ports[0], Number(id)), expected);

for (const [scenario] of W.scenarios.slice(0,5)) {
  const d = W.demo(scenario);
  const ship = d.state.ships[0];
  const home = d.dock(ship);
  const fuel = ship.fuel;
  const tank = d.specs(ship).fuel;
  const credits = d.state.credits;
  if (fuel < tank) {
    const hydrogen = ship.cargo.agni;
    d.refuel(ship);
    assert.equal(ship.fuel, Math.min(tank, fuel + 5));
    assert.equal(ship.cargo.agni, hydrogen - 1);
    assert.equal(d.state.credits, credits);
  }
  const offer = d.market(home).offers.find(item => item.resource === "water");
  const stock = offer.stock;
  d.trade(ship, home, "water", 2, "buy");
  assert.equal(offer.stock, stock - 2);
  assert.equal(ship.cargo.water, 2);
  assert.equal(d.state.credits, credits - 2 * offer.buy);
  d.transfer(ship, home, "water", 2, "personal", "store");
  assert.equal(ship.cargo.water, 0);

  const [from, to] = W.data.ports;
  const expected = d.quote(ship, [to]);
  const before = ship.fuel;
  d.route(ship, [to]);
  assert.throws(() => d.trade(ship, home, "water", 1, "buy"), /в пути/);
  d.advance(expected.seconds);
  assert.equal(ship.star, to);
  assert.equal(ship.fuel, before - expected.fuel);
  d.maneuver(ship, "station", "docked");
  d.advance(5);
  assert.equal(d.dock(ship), W.portKey(to,"station"));
  assert.equal(ship.fuel, before - expected.fuel - 1);
}

{
  const d=W.demo("starter"),ship=d.state.ships[0],key=d.dock(ship);
  const storageBefore=d.stock("personal",key).iron ?? 0;
  const holding=ship.cargo.iron;
  d.transfer(ship,key,"iron",3,"personal","store");
  assert.equal(ship.cargo.iron,holding-3);
  assert.equal(d.stock("personal",key).iron,storageBefore+3);
  assert.throws(()=>d.transfer(ship,key,"iron",1,"corporate","store"),/Нет права/);
  const old=d.specs(ship).cargo;
  d.fit(ship,3);
  assert.equal(d.specs(ship).cargo,old+20);
  const asteroid=d.visible(ship.star).find(site=>site.id==="asteroids");
  d.maneuver(ship,asteroid.id,"approach");
  d.advance(5);
  const r=asteroid.resources[0],q=d.quota(ship,asteroid,r).remaining;
  const cargo=ship.cargo[r]??0;
  d.mine(ship,asteroid,r);
  const qty=ship.job.qty;
  assert.equal(d.quota(ship,asteroid,r).remaining,q-qty);
  d.advance(10);
  assert.equal(ship.cargo[r],cargo+qty);
  d.maneuver(ship,W.data.surface.site,"orbit");
  d.advance(5);
  d.land(ship,d.state.projects[0].sector);
  d.surfaceAction(ship,.57,.50,true);
  assert.equal(ship.visited.buildings.length,1);
  assert.throws(()=>d.route(ship,[W.data.ports[1]]),/поверхности/);
}

{
  const d=W.demo("starter"),ship=d.state.ships[0],remote=W.portKey(W.data.ports[1],"station");
  const quote=d.market(remote).offers.find(o=>o.resource==="water");
  const available=quote.stock,credits=d.state.credits;
  d.reserve(remote,"water",2);
  const id=d.state.reservations[0].id;
  assert.equal(quote.stock,available-2);
  assert.equal(d.state.credits,credits-2*quote.buy);
  assert.throws(()=>d.reservation(ship,id,"collect"),/Состыкуйтесь/);
  d.reservation(ship,id,"cancel");
  assert.equal(quote.stock,available);
  assert.equal(d.state.credits,credits);
  d.route(ship,[W.data.ports[1]]);
  d.advance(30);
  d.research(ship);
  d.advance(100);
  assert.ok(d.state.known.has(W.data.ports[1]));
  assert.equal(d.state.credits,credits-10);
}

{
  const d=W.demo("trader"),ship=d.state.ships[0];
  const from=d.dock(ship),to=W.portKey(W.data.ports[1],"station");
  const initial=d.stock("personal",to).iron;
  d.plan(ship,{kind:"haul",from,to,resource:"iron",quantity:3});
  d.advance(100);
  assert.equal(d.state.taskHistory[0].status,"done");
  assert.equal(d.stock("personal",to).iron,initial+3);
}
{
  const d=W.demo("starter"),ship=d.state.ships[0],key=d.dock(ship);
  const offer=d.state.dataOffers[0], credits=d.state.credits;
  d.dataListing(ship,key,"buy",{id:offer.id});
  assert.equal(d.state.credits,credits-offer.price);
  assert.ok(offer.systems.every(id=>d.state.purchased.has(id)));
  assert.throws(()=>d.dataListing(ship,key,"buy",{id:offer.id}),/уже известны/);
  d.dataListing(ship,key,"publish",{price:20,region:offer.region});
  const own=d.state.dataOffers.find(item=>d.isOwn(item));
  assert.deepEqual(own.systems,[W.data.ports[0]]);
  d.dataListing(ship,key,"remove",{id:own.id});
  assert.equal(d.state.dataOffers.some(item=>d.isOwn(item)),false);
  d.listing(ship,1,2);
  assert.equal(d.stock("personal",key).iron,2);
  assert.equal(ship.cargo.iron,8);
  d.listing(ship,null,2,"publish",{key,resource:"iron",price:10});
  assert.equal(d.stock("personal",key).iron,0);
  d.listing(ship,d.state.listings.find(item=>d.isOwn(item)).id,null,"cancel");
  assert.equal(d.stock("personal",key).iron,2);
}
{
  const d=W.demo("scout"),ship=d.state.ships[1];
  d.research(ship);
  d.advance(1);
  const star=ship.star;
  const before=d.state.credits;
  d.pauseResearch(ship);
  assert.equal(ship.job,null);
  d.maneuver(ship,"station","docked");
  d.advance(5);
  assert.equal(ship.pausedScan.star,star);
  d.research(ship);
  d.advance(100);
  assert.equal(d.state.credits,before);
  assert.ok(d.state.known.has(star));
}
{
  const d=W.demo("parallel"),ship=d.ship(46), initial=ship.fuel;
  d.scoop(ship);
  assert.equal(ship.fuel,initial+2);
  assert.throws(()=>d.scoop(ship),/остывает/);
  d.advance(10);
  d.scoop(ship);
  assert.equal(ship.fuel,initial+4);
}
console.log("6 эталонных маршрутов Go, 5 сценариев и проверки взаимосвязанных операций прошли.");

{
  const shared={},d=W.demo("portal",null,shared,"navigator"),s=d.ship(41);
  assert.throws(()=>d.portalTravel(s,"asterion"),/открытую/);
  const credits=d.state.credits;
  d.portalContribute(s,50);
  assert.equal(d.state.portal.active,true);
  assert.equal(d.state.credits,credits-50);
  d.portalTravel(s,"asterion");
  assert.equal(s.star,W.frontier.entry);
  assert.equal(W.path(s.star,W.data.ports[0]),null);
  d.portalTravel(s,"edem");
  assert.equal(W.galaxyOf(W.stars.get(s.star)),"edem");
}
{
  const d=W.demo("starter",null,{},"pilot"),s=d.ship(41),port=d.dock(s);
  const quote=d.quoteOffer(port,"water").buy;
  const before=d.state.credits;
  assert.throws(()=>d.trade(s,port,"water",1,"buy",quote-1),/Цена изменилась/);
  assert.equal(d.state.credits,before);
  const items=[{id:"iron",qty:2},{id:"agni",qty:2}];
  const iron=s.cargo.iron;
  assert.throws(()=>d.transferBatch(s,port,[{id:"iron",qty:1},{id:"agni",qty:200}],"personal","store","invalid"),/остаток/);
  assert.equal(s.cargo.iron,iron);
  d.transferBatch(s,port,items,"personal","store","batch");
  d.transferBatch(s,port,items,"personal","store","batch");
  assert.equal(s.cargo.iron,iron-2);
  assert.equal(d.state.logistics.length,1);
  assert.throws(()=>d.transferBatch(s,port,[{id:"iron",qty:1}],"personal","store","batch"),/уже подтверждён/);
  d.route(s,[5,13]);
  assert.equal(s.reservedFuel,2);
  d.cancelRoute(s);
  assert.equal(s.reservedFuel,0);
  const resumed=W.demo("starter",d.snapshot(),null,"pilot");
  resumed.advance(10);
  assert.equal(resumed.ship(41).star,5);
}
{
  const shared={},owner=W.demo("trader",null,shared,"owner"),receiver=W.demo("starter",null,shared,"carrier");
  const source=owner.ship(41),carrier=receiver.ship(41),to="5/station";
  const contract=owner.deliveryCreate(source,{to,resource:"iron",quantity:3,collateral:30,reward:10,hours:1});
  receiver.deliveryAction(carrier,contract.id,"accept");
  receiver.route(carrier,[5]);receiver.advance(5);
  receiver.maneuver(carrier,"station","docked");receiver.advance(5);
  receiver.deliveryAction(carrier,contract.id,"finish");
  const restored=W.demo("trader",owner.snapshot(),shared,"owner");
  assert.equal(restored.stock("personal",to).iron,15);
  assert.equal(W.demo("trader",restored.snapshot(),shared,"owner").stock("personal",to).iron,15);
}
console.log("Дополнительно проверены портал, изменение цены без списания, атомарный перенос и повтор, отмена маршрута, расчёты между профилями.");
